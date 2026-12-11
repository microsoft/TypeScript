---
name: minimal-repro-from-server-crash
description: >
  Autonomously turn ONE deduplicated TypeScript server bug (artifact pair plus a serverlog-triage
  row) into a minimal, generic, self-contained, historically verified regression test or a
  well-evidenced terminal classification. Covers legacy and migrated layouts, choosing the harness
  (compiler vs fourslash vs white-box vs server lifecycle), reconstructing the crashing (often
  mid-edit) buffer, instrumenting to characterize the crash,
  confirm-then-reduce minimization, choosing a post-fix-stable assertion, and the test deliverable.
  Verifies the bug at the run's base commit AND at current main; when it no longer reproduces on
  current main, finds and records the PR that fixed it. Scope is reproduction only — it produces a
  failing/crashing test (or a fixed-by-PR note), not a fix. Also supports an unattended pipeline
  mode (§6c) that emits a test patch, evidence, and a JSON result. Use when asked to reproduce,
  minimize, or write a regression test for a server crash. Reads serverlog-crash-primer
  for artifact/harness mechanics.
---

# Reproduce & minimize one server crash into a regression test

Per-bug executor for the ServerErrors workflow: take a **single deduplicated bug** (a row from a
**serverlog-triage** table) and produce a **minimal, self-contained test** that deterministically
reproduces it on current `main`, or prove why it is already fixed or is not a discrete deterministic
defect. Scope ends at a verified reproduction/classification — no fix, no fix-verification, no fix
PR unless the user explicitly extends scope.

Read **serverlog-crash-primer** first for artifact anatomy, the crash taxonomy, the replay harness,
and worktree gotchas. Distilled from bugs across runs #4380/#4459/#4532/#4601.

## Autonomy and input contract

The coordinator must supply: artifact paths, all affected repos/comment links, normalized signature,
symptom class, triggering request, run-base SHA/date, target worktree, harness guess, and prerequisite
flags. Treat these as hypotheses to verify, not conclusions to repeat.

Work autonomously:

- inspect the worktree and detect whether sources live at `internal/` or `tsc/internal/`;
- install subject-repository dependencies when required to reproduce imports/project state;
- never copy, import, or rely on `node_modules` in the committed minimal test;
- use temporary instrumentation freely, but remove it before handoff;
- do not stop at the first non-crashing reduction or ask the user to choose routine next steps;
- return only after satisfying one terminal outcome in the triage skill's completion contract.

---

## 0. Pick the harness

From the crash (or the triage row's `repro_harness` guess):
1. **Checker / type-checking** (`<source-prefix>/checker/…` with no
   `<source-prefix>/ls/…` above it, or a `fatal error: stack overflow`) → **compiler test**
   (`<testdata-root>/tests/cases/compiler/*.ts`).
   - *Subtle:* a checker crash often does **not** reproduce via fourslash — the LS lazily checks a
     lone file around the requested position and never reaches the flow/analysis path (bug **G**:
     `for (const a of a)` only overflowed as a compiler test).
2. **Language service** (`<source-prefix>/ls/…`: signatureHelp, formatting, hover, completions) →
   **fourslash test** (`<source-prefix>/fourslash/tests/*_test.go`).
3. **Invisible from the response** (OOM, quadratic blow-up, a result deduped before the client sees
   it) → **white-box unit test** that calls the *unexported* function directly and asserts a
   **scaling property**, not exact output (bug **D**; see §5). Never ship an actual-OOM/timeout test
   — it's flaky.
4. **Server lifecycle / output pipeline** (the handler succeeds but the connection closes while
   encoding or writing the result) → a focused `<source-prefix>/lsp` server test. Drive the
   queue/write loop directly and assert both the failed request's outcome and that a subsequent
   response is delivered.

Then: reproduce from replay (primer §4) → reconstruct the buffer (§1) → confirm the real content
crashes (§2) → reduce (§3) → pick a post-fix-stable assertion (§4) → ship the deliverable (§6).

---

## 1. Reconstruct the exact crashing buffer — including MID-EDIT state

The replay is JSON-RPC lines. Apply `didOpen`, then **every** incremental `didChange` up to the
failing request, to rebuild the buffer *as the server saw it at crash time*. The real trigger is
very often a **transient mid-edit state**, not the stored source — bug **G**'s real trigger was a
one-char deletion turning `for (const pipe of pipes)` into `for (const pipe of pipe)` (author
mid-way from `pipes`). Reconstructing this confirms your repro matches the real crash **and**
explains any "expected" errors in a compiler baseline (the transient code is genuinely erroneous).

```python
import json
msgs = [json.loads(line) for line in open("<artifact>.replay.txt") if line.strip()]
target_uri = "<exact URI from the failing request>"
crash_idx = 0  # index of the failing request
buf = None

def utf16_index(line, units):
    seen = 0
    for i, ch in enumerate(line):
        if seen == units:
            return i
        seen += 2 if ord(ch) > 0xffff else 1
        if seen > units:
            raise ValueError("position splits a UTF-16 surrogate pair")
    if seen == units:
        return len(line)
    raise ValueError("UTF-16 column is past end of line")

def offset(text, position):
    lines = text.splitlines(keepends=True)
    if not lines or text.endswith(("\n", "\r")):
        lines.append("")
    line = position["line"]
    return sum(map(len, lines[:line])) + utf16_index(lines[line], position["character"])

for idx, msg in enumerate(msgs):
    if idx > crash_idx:
        break
    params = msg.get("params", {})
    td = params.get("textDocument", {})
    if msg.get("method") == "textDocument/didOpen" and td.get("uri") == target_uri:
        buf = td["text"]
    elif msg.get("method") == "textDocument/didChange" and td.get("uri") == target_uri:
        for change in params.get("contentChanges", []):
            if "range" not in change:
                buf = change["text"]
                continue
            start = offset(buf, change["range"]["start"])
            end = offset(buf, change["range"]["end"])
            buf = buf[:start] + change["text"] + buf[end:]

assert buf is not None
open("/tmp/reconstructed.ts", "w").write(buf)
```
This handles multiline edits, whole-document replacements, CRLF line starts, and UTF-16 LSP
columns. Find the target URI and crash index by listing request indices/methods/positions. If the
last request is ambiguous, replay prefixes or use `-simple`/`-superSimple` to identify which request
actually triggers the failure.

**Fresh parse vs incremental parse:** if the reconstructed *final* content doesn't crash but the
replay does, the corrupt AST came from **incremental reparsing** after edits — reproduce the last
`didChange` with fourslash editing (`f.Insert`, `f.Backspace`, `f.DeleteAtCaret`, `f.Replace`)
rather than a static file. Always check whether a fresh parse of the final buffer is sufficient
before preserving edit history in the test.

---

## 2. Confirm-then-reduce

Confirm the **full/real content** crashes in the chosen harness *before* minimizing. Embed the whole
file; handle backticks by splitting: `` `..` + "`" + `..` ``. For large files, **line-range
bisection**: format/hover/check a `[lo:hi]` slice and binary-search the crashing span — watch for
constructs that need *both* ends (an unterminated brace that swallows everything up to a later
balancing token: reducing either side "fixes" it spuriously). When hand-reduction keeps "fixing" it,
ship the smallest verified *real* slice rather than an over-reduced synthetic that no longer trips
the same path.

---

## 3. Systematic minimization — toggle each ingredient against the (still-crashing) code

Reduce against the **unfixed** code, so "still crashes" is the signal. For each candidate confirm it
*still reproduces*; keep only load-bearing elements; verify each ingredient is necessary by removing
it and watching the crash disappear. This session:
- **G**: the function wrapper and the `forEach` callback were droppable; a call (`a()`) **and** a
  later narrowing read (`a;`) were both essential → `for (const a of a) { a(); a; }`.
- **H**: needed **both** a grammar-broken member (`a?: U =`) **and** a sibling member referencing the
  same unresolved type (`b?: (p: U) => void`); the `g`/`o?.b` indirection and the call argument were
  droppable.
- **I**: element **nesting** (`<a><b …`), the `=`, and a **newline before the closing tag** were all
  essential; single-line / single-element variants didn't crash.

Rules: **make committed tests generic** — no repo names, issue numbers, artifact names, or provenance
in test names, identifiers, file names, or comments. Describe the language/server invariant being
protected. Keep provenance and exact issue-comment links in the git-excluded `BUG-*.md`. Minimize but
do not over-reduce past the true trigger; re-run after every change.

---

## 4. Pick a post-fix-stable assertion (so it's a true regression test)

The test must **fail/crash pre-fix** and be written so it **passes once the bug is eventually
fixed** — even though fixing is out of scope here. Recovered panics surface as a request **error**
(`sendRequest` → `t.Fatalf`), so any verb fails pre-fix; choose the verb whose *post-fix* result is
well-defined:
- signatureHelp on broken code → post-fix returns a recovered signature →
  **`VerifyBaselineSignatureHelp`** (records the label) or **`VerifyNoSignatureHelpForMarkers`** if
  none is expected.
- formatting / rangeFormatting → **`FormatDocument`** / **`FormatSelection`**.
- checker stack overflow → **compiler test**: pre-fix fatally overflows the runner; post-fix emits a
  normal `.errors.txt` baseline. (The input is usually erroneous — errors are *expected*; sanity-check
  the codes against a near-identical non-crashing variant or the pinned `node_modules/.bin/tsc`.)
- perf/OOM/invisible → white-box **scaling ratio** (§5): measure work at `K` and `2K`, assert
  `work(2K) <= 3*work(K)`; O(K²) ~quadruples (fails), linear ~doubles (passes). Ratio-based so it's
  fix-agnostic.

Avoid asserting exact text for a crash repro — a later unrelated change could legitimately alter it.

However, "does not crash" is not enough when the result has user-visible semantics. Establish the
intended output using a non-colliding control case and, where useful, Strada. If the fix changes
hover/signature/format output, verify the baseline represents the intended instantiated type or
display, not merely a fallback that avoided the panic. Exact output is appropriate when that output
is the mechanic under test.

Guard the test with `defer testutil.RecoverAndFail(t, "Panic on fourslash test")` so a returning
panic fails loudly instead of passing silently.

---

## 5. White-box tests for invisible bugs (OOM / quadratic / deduped results)

When the crash is a resource blow-up whose *result* is invisible to the client (bug **D**: the
go-to-implementation worklist accumulated O(K²) entries but the LSP response deduped by node, so
nothing showed), write a `package <pkg>` test that:
- builds an in-memory `compiler.Program` from `vfstest.FromMap` (+ `bundled.WrapFS`,
  `bundled.LibPath()`), then `program.BindSourceFiles()` and `GetSemanticDiagnostics(...)`;
- constructs a minimal `LanguageService{program, converters}` and calls the **unexported** function
  directly, inspecting the **pre-dedup internal** accumulation;
- asserts a **ratio** across `K` and `2K` so it captures the complexity class, not a magic number.

Deterministic where an OOM test is flaky, and it pins the exact internal quantity that blew up.

---

## 6. Deliverable

Per bug, its own `git worktree` off `main` containing:
- The minimal test (generic name): `<source-prefix>/fourslash/tests/<feature>_test.go`,
  `<testdata-root>/tests/cases/compiler/<feature>.ts`, or a white-box
  `<source-prefix>/<pkg>/<feature>_test.go`
  (+ accepted baselines for compiler/fourslash-baseline tests).
- A `BUG-<id>-<slug>.md` at the worktree root: server-log source (run # + repo + **comment link**,
  primer §1), crash signature, root-cause notes, the minimal repro, and how-to-reproduce (the
  worktree test command **and** the original replay command). Keep these out of git via
  `.git/info/exclude` (e.g. `/BUG-*.md`) — local-only.
- **Verified reproducing (two points in history):**
  1. Run the test at the run's base `main` (the commit the serverlogs ran against — see §6a) and
     confirm it **fails/crashes** there. This proves the bug was real *at run time*.
  2. Run the test at **current `main`** (HEAD of the worktree). Two outcomes:
     - Still fails/crashes → the bug is **live**; proceed as a normal repro.
     - **No longer reproduces** → it was **fixed between the run and now**. Do **not** treat this as a
       bad repro — go to §6a to find the PR that fixed it and record it in the output table.
  (Fatal overflow: run `go -C "$go_root" test -parallel=1 -v ...` to attribute it. See primer §5
  for fourslash embedded-file requirements.)

Scope ends here — do **not** write or apply a fix, and do not commit/push (the user owns git). Report
the bug's root cause and either the verified live repro **or** the fixing-PR reference (§6a).

Use a durable worktree path such as `~/wt-<slug>`, not `/tmp`, when the user will review or continue
the work later.

---

## 6a. If it doesn't reproduce on current `main`: find the fixing PR

A `[ServerErrors]` run is pinned to whatever `main` was at run time; a fix merged *after* that
commit makes the bug vanish on today's `main`. When step 2 above no longer reproduces, identify the
PR that fixed it and record it — don't silently drop the bug or over-minimize chasing a ghost.

1. **Get the run's base commit.** Prefer the run manifest's `compiler.sha` (primer §1b: inferred
   from each shard's timestamped compiler clone, because no artifact records the SHA;
   `.rawError.txt`/`metadata.json` only say `"newTsResolvedVersion":"main"`, and the ADO build's
   `sourceVersion` is the harness, not the compiler). If unavailable, use the run **date** as a
   lower bound (`git log --until=<run-date> -1 origin/main`).
   If the SHA predates the repository migration and is not reachable in the current repository,
   create the base worktree from the legacy `microsoft/typescript-go` clone. Do not mistake an
   unreachable migrated SHA for evidence that the crash is gone.
2. **Confirm the delta:** the test crashes at the base commit and passes at `origin/main` (HEAD).
   (Use a throwaway worktree or `git stash`+`checkout` for the base commit; keep the test file.)
3. **Pinpoint the fixing commit** — either is fine:
   - **Bisect** (most reliable): `git bisect start origin/main <base-sha>`, marking the test result
     at each step (`bisect run` with a script that returns non-zero on crash) → first "good" commit.
   - **Pickaxe / path log** on the crashing file or function (from the stack signature):
     ```sh
     git log --oneline <base-sha>..origin/main -- <source-prefix>/ls/signaturehelp.go
     git log --oneline -S"getContainingArgumentInfo" <base-sha>..origin/main
     ```
4. **Map commit → PR.** The repositories squash-merge with a `(#NNNN)` suffix in the subject
   (e.g. `487baf0cc7 Fix concurrent extractionCache read/write (#4562)`):
   ```sh
   git show -s --format='%H %s' <fixing-sha>        # extract the (#NNNN)
   gh pr view <NNNN> --repo <upstream-containing-commit> --json number,title,url,mergedAt
   ```
   If the subject has no `(#NNNN)`, find it by SHA or message:
   `gh pr list --repo <upstream-containing-commit> --state merged --search "<fixing-sha> OR <keywords>"`.
5. **Record it in the output table** (the triage bug table / the BUG doc): set
   `fix_status = fixed_upstream`, `fixed_by_pr = #NNNN` (+ the fixing commit SHA and title). Note the
   bug is **already resolved on `main`** — no new fix is warranted. Optionally still keep the minimal
   regression test if the fixing PR shipped **without** one (check
   `gh pr view <NNNN> --json files`), so the guard is preserved; otherwise drop it.

> Complementary case (handled in triage, not here): a fix sitting in an **open, unmerged** PR won't
> change current `main`, so the bug still reproduces — that's found by an open-PR signature search in
> the **serverlog-triage** skill, not by this reproduce-on-main check.

## 6b. Worker result contract

Return a compact structured result to the coordinator:

| field | required content |
|---|---|
| `bug_id` | coordinator's stable deduplication ID |
| `root_cause` | concrete violated invariant and causal path, not only the panic text |
| `minimal_trigger` | smallest verified syntax/project/edit ingredients |
| `test_path` | generic committed test, or `none` with terminal classification |
| `run_base_result` | revision/repository, exact command, and failure signature |
| `current_result` | revision/repository, exact command, and outcome |
| `fix_status` | live, fixed upstream, fix in flight, resource classification, or blocked |
| `fixed_by_pr` | verified PR/commit and test-coverage status when applicable |
| `worktree` | durable path |
| `provenance_doc` | git-excluded BUG document path |
| `cleanup` | confirmation that instrumentation and generated investigation files were removed |

Do not return prose-only advice, a speculative test, or a test that was run at only one revision.

## 6c. Pipeline mode (unattended, per-report automation)

When the coordinator runs in **serverlog-triage §8** pipeline mode, everything above still applies,
with these overrides. The canonical coordinator is `tools/serverlog/service.py`; its machine
contract and operational commands are documented in `tools/serverlog/README.md`.

- **Location:** work only in the coordinator-assigned `$RUN/wt/<bug_id>` worktree. The BUG document
  is `$RUN/bugs/<bug_id>/BUG.md` (not a git-excluded file at the worktree root). Never commit, push,
  comment, or open issues/PRs; never ask questions — record a `blocked-*` status with evidence
  instead.
- **Artifacts:** read inputs from the run manifest paths (`$RUN/RepoResultsN/...`). Use each repo's
  `repo_sha` and `repro_steps` from the manifest when a clone is required (§0 prerequisites).
- **Deliverables:** in addition to the §6b result (returned as JSON with exactly those fields plus
  `bug_id` and `status`), write:
  - `$RUN/bugs/<bug_id>/test.patch` — `git -C <worktree> diff` against current `main`, containing
    only the generic test and accepted baselines (no instrumentation, lockfile churn, or BUG doc);
  - `$RUN/bugs/<bug_id>/evidence/` — the exact run-base and current commands, their trimmed output,
    and the reconstructed crashing buffer.
- **Budget:** if the assigned budget runs out before a terminal outcome, stop cleanly. Revert
  instrumentation, save partial evidence (minimization stage reached, smallest still-crashing
  input), and return `status: budget-exhausted` so the run can resume from that point.
- **Self-check before returning:** apply `test.patch` to a clean current-`main` checkout and confirm
  the recorded failure. Then grep the patch for every affected repo name, owner, artifact name, and
  tracking-issue number, and fix any hit. The coordinator's independent verifier repeats both checks.

---

## 7. Instrumentation to characterize the crash (optional)

To pin the exact crash site for the BUG doc: the server `recover()`s and runs over a pipe, so stderr
is swallowed — temporarily `os.WriteFile("/tmp/crash.txt", debug.Stack(), 0o644)` at the recover site
(`<source-prefix>/lsp/server.go`) or the suspected code point, then read the file. For a *fatal*
crash the Go stack prints directly; run the package `-parallel=1 -v` to attribute it. The checker
already imports an internal `debug`; alias `rtdebug "runtime/debug"` for `Stack()` to avoid the
clash. Fully **revert instrumentation** afterward (these are throwaway edits in source files that
hold no other work of yours).

---

## 8. Optional handoff when the user explicitly asks for a fix

This skill's default deliverable remains reproduction-only. If the user explicitly extends the task
through fixing, review, or PR preparation, continue from the verified repro with these gates:

1. **Define correct behavior before editing.** Compare Strada and a non-crashing control. If Strada
   shares the crash, use its normal equivalent to establish expected output.
2. **Fix the root cause, not the assertion.** Do not weaken debug assertions. Correct the caller,
   symbol selection, lifecycle boundary, or worklist behavior that violated the invariant.
3. **Preserve unrelated behavior.** For alias/symbol fixes, test merged and pure-alias paths. For
   server-loop fixes, distinguish serialization failures from genuine transport failures and prove
   the loop serves a later message.
4. **Review in rounds.** Run a behavioral/code-quality review after the first fix, implement
   actionable findings, then run a fresh independent review. Pay attention to semantic fidelity,
   not only crash avoidance.
5. **Keep committed tests generic.** Issue/repo provenance belongs only in the local `BUG-*.md` and
   PR description.
6. **Run final gates:** `npx hereby build`, `npx hereby test`, `npx hereby lint`, then
   `npx hereby format`. Treat fourslash tests skipped because bundled files were not embedded as
   invalid validation; rerun without the `noembed` tag. Inspect and remove install-only lockfile
   churn.
7. **Prepare review artifacts:** provide a concise root-cause explanation, the exact tracking-issue
   comment permalink, a commit message, PR title, and the repository PR-template body with an honest
   checklist.

For response-serialization failures, compare the architecture with Strada: Strada serializes a
request response inside `Session.onMessage`'s `try`, so serialization exceptions become a failure
response. tsgo's asynchronous `writeLoop` must recreate that request-local recovery explicitly
without hiding broken-pipe or other transport failures.
