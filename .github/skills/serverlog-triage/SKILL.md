---
name: serverlog-triage
description: >
  Autonomously take a complete typescript-error-deltas [ServerErrors] run from raw artifacts through
  deduplicated root-cause triage and one verified minimal reproduction per distinct live bug. Covers
  artifact inventory, the fatal-crash catch-all trap, stack-signature clustering, many-to-many
  repo-to-bug attribution, race/OOM/server-loop diagnosis, run-base versus current-main verification,
  fixing-PR attribution, durable per-bug worktrees, and fan-out to reproduction workers. Also
  defines an unattended pipeline mode (one run per report: scripted artifact acquisition, stable
  bug IDs, cross-run dedup, resumable state, machine-readable outputs, and a gated issue proposal
  for a separate publisher). Use when asked to identify, categorize, deduplicate, triage, or
  reproduce a whole ServerErrors run, or when running as per-report automation. Reads
  serverlog-crash-primer and delegates each distinct bug under minimal-repro-from-server-crash.
---

# Autonomously triage and reproduce a complete serverlog run

Run-level coordinator for the complete ServerErrors workflow: given a whole run (dozens of repos,
one crash artifact each), produce the **minimal set of distinct root-cause bugs**, correctly
deduplicated and attributed, then drive every distinct bug to a verified reproduction or a
well-evidenced terminal classification. Per-bug minimization follows
**minimal-repro-from-server-crash**. Fixing remains out of scope unless the user explicitly asks.

Read **serverlog-crash-primer** first for artifact anatomy, the symptom taxonomy, the replay harness,
and environment gotchas. Distilled from runs #4380/#4459/#4532/#4601.

---

## 0. Autonomy contract

Complete the workflow without asking the user to sequence phases or approve routine investigation:

1. Discover the tracking issue, artifacts, repository layout, and run-base commit from the supplied
   inputs. Given only a tracking-issue URL, run the primer's `scripts/fetch_run.py` (primer §1b) to
   download every artifact and build the run manifest. If a path differs only by an obvious typo
   such as `ReproResults` versus `RepoResults`, locate the existing directory and continue.
2. Inventory every artifact pair and create a durable run table before deep investigation.
3. Replay every catch-all or stackless artifact. Install a repository's dependencies when imports or
   project state require them, but never use `node_modules` as part of the committed minimal repro.
4. Deduplicate completely **before** creating per-bug worktrees or workers.
5. Drive each distinct bug through the per-bug repro contract. Do not stop after printing the table.
6. Update the table as evidence changes the classification; preserve many-to-many repo attribution.
7. Continue until every artifact and every distinct bug has a terminal status defined in §7.

Ask the user only when access is denied, required artifacts are genuinely absent after discovery,
or an action would be destructive or require credentials. Do not ask whether to download ordinary
dependencies, create worktrees, instrument a throwaway checkout, or proceed to reproduction.

## 0a. Goal & mental model

- The unit of triage is a **root-cause bug**, not a repo and not an error string.
- **One bug spans many repos** (bug B — concurrent map — hit cypress, freeCodeCamp, drizzle) and
  **one repo can surface multiple bugs** across its requests. Attribution is many-to-many.
- The same surface message hides many bugs (see §1). Never trust the message; cluster by **stack
  signature**.
- Output is a **deduplicated bug table** (§4) — the contract phase 2 consumes.

## 0b. Run inventory — account for every artifact

Create one inventory row per repo/artifact pair with: repo, pinned repo SHA, raw-error path,
replay path, tracking-comment permalink, reported method/message, artifact readability, and triage
status. Validate:

- every `.rawError.txt` has its matching `.replay.txt` (or explicitly record the missing half);
- every (group comment, repo) entry and every artifact is represented exactly once — a repo listed
  under several group comments gets one inventory row per artifact pair, with all its comment links;
- corrupt/empty artifacts remain visible as blocked rows rather than silently disappearing;
- the run-base compiler SHA/date is recorded separately from each subject repository's pinned SHA.

The final artifact count must reconcile with the tracking issue and the deduplicated bug table.

## 1. The catch-all trap (do this first)

A huge fraction of a run reports identically as **`Server connection closed prematurely: undefined`**,
method **`unknown`**. Per the primer's taxonomy this is the bucket for *every* fatal
(recover-bypassing) crash **and** OOM — it is **not one bug**. Before any counting:
1. For each "undefined/unknown" repo, open `.rawError.txt`. If it has a Go stack (`fatal error: …`),
   use it. If it's only a status blob, **replay** to get the stack (primer §4).
2. Separately bucket the ones with **no stack even after replay** and a climbing RSS → candidate
   **OOM** (bug D was this).
Skipping this step makes a 5–9-bug run look like "1 error."

## 2. Bucket by symptom class, then cluster by signature

**Step A — symptom class** (primer §3): recovered panic / unrecovered panic / runtime fatal crash /
data race / OOM. Handle each
with the right lens:
- **Recovered panic**: `.rawError.txt` (or `-test.v` replay log) has the panic message + stack.
- **Unrecovered panic**: raw output starts with `panic:` without the recovered-request marker.
- **Runtime fatal crash**: Go stack starts with `fatal error:`; stack overflow vs `concurrent map …` are
  already different classes.
- **Data race**: invisible without `-race`. If a repo has auto-import / parallel-load activity and no
  deterministic crash, re-run the replay under `-race` before concluding "no bug."
- **OOM**: no stack. Characterize by the hot code path (which request + which file/type shape), not a
  signature. Measure peak RSS and retained heap; do not infer OOM merely because CI reported a
  premature close.
- **Server-loop teardown**: no stack and no OOM growth. Instrument loop exits and the errgroup
  cancellation path. A JSON marshal failure in `writeLoop`, for example, is a protocol-pipeline bug,
  not a runtime fatal crash.

**Step B — stack signature** (within recovered/panic/fatal buckets): compute a normalized signature =
the **top K frames** (K≈5–8) as `pkg.Func` names, dropping addresses, argument dumps, and (optionally)
line numbers so minor drift doesn't split a cluster. Cluster equal signatures = one bug. Examples of
distinct signatures from this session:
- `flow.go getTypeOfDottedName ↔ getExplicitTypeOfSymbol` (repeating) → **G**, stack overflow.
- `checker.go getCannotFindNameDiagnosticForName ← resolveEntityName ← … ← nodebuilder` → **H**.
- `ls/signaturehelp.go getContainingArgumentInfo` "Not a subspan" assert → **I**.
- `format/span.go` "Token end is child end" (full-doc) vs (rangeFormatting) → **F1** vs **F2** (same
  message, *different* entry path → two bugs; signature disambiguates).

Tips:
```sh
# quick signature: first ~8 tsgo frames, names only
grep -E "(typescript-go|TypeScript/tsc)/internal/" <rawError>.txt | grep -vE "\.s:|runtime" \
  | sed -E 's#\(.*##; s#^[[:space:]]+##' | head -8
```
- **Same message ≠ same bug** (F1/F2). **Different message can be same bug** if the signature matches.
- For recursion/overflow, signatures repeat a 2–3 frame cycle — key on the cycle, not its depth.

## 3. Attribution

For each bug cluster record: **representative repos** (all that map to it), the **comment link** per
repo (primer §1: `gh api …/issues/<run#>/comments` + grep the repo), the **symptom class**, and the
**triggering request** (hover / signatureHelp / completion / formatting / go-to-impl). Note flags a
repro will need: `needs_race`, `needs_node_modules` (imports/@types/project refs), `needs_mid_edit`
(crash only in a transient didChange state).

## 4. Handoff contract — the bug table

Emit a structured table (a SQL table like this session's `bugs`, or markdown) — one row per distinct
bug. Suggested columns:

| column | meaning |
|---|---|
| `id` | short label (A, B, …, or a slug) |
| `stack_signature` | normalized top-K frames (the dedup key) |
| `symptom_class` | recovered / panic / fatal / race / oom |
| `message` | surface message (may be shared across bugs) |
| `repos` | all attributed `owner/repo` |
| `comment_links` | `issues/<run#>#issuecomment-<id>` per repo |
| `trigger_request` | LSP method that fired it |
| `needs_race` / `needs_node_modules` / `needs_mid_edit` | repro prerequisites |
| `repro_harness` | first guess: compiler / fourslash / white-box (see below) |
| `fix_status` | `live` / `fixed_upstream` (merged after the run) / `fix_in_flight` (open PR) |
| `fixed_by_pr` | the PR that fixed/would fix it: `#NNNN` (+ commit SHA) when known |
| `run_base_result` / `current_result` | exact test/replay outcome at both points in history |
| `test_path` / `worktree` | durable reproduction deliverable |
| `status` | one of the terminal states in §7, or a concrete in-progress state |

**Guess the harness now** (it's a triage output; primer + repro skill define it):
- checker-only stack / `fatal error: stack overflow` → **compiler test**;
- `<source-prefix>/ls/…` (signatureHelp, formatting, hover, completion) → **fourslash test**;
- OOM / result invisible in the client response → **white-box** unit test.

## 5. Autonomous orchestration — fan out one repro worker per bug

After the table is deduped:
1. Resolve the current target repository and detect legacy versus migrated layout using the primer.
2. Create one durable `~/wt-<run>-<slug>` worktree per distinct bug. Never use `/tmp` for a
   deliverable the user will inspect.
3. Hand each row to a **minimal-repro-from-server-crash** worker, passing the complete contract:
   artifact paths, all comment links/repos, normalized signature, symptom class, triggering request,
   run-base SHA/date, harness guess, prerequisite flags, target worktree, and suspected related PRs.
4. Run independent workers in parallel only after deduplication. Keep race/OOM profiling concurrency
   low enough that workers do not distort one another's memory or timing measurements.
5. Collect the worker's evidence into the table: minimized trigger, test path, run-base result,
   current-main result, fixing PR if any, and terminal status.
6. If a worker reports "does not reproduce," require its attempted replay modes, dependency state,
   reconstructed final buffer, run-base/current distinction, race attempt where relevant, and
   resource measurements before accepting the result. Retry narrower unanswered questions rather
   than restarting the same investigation.
7. Keep a per-bug `BUG-<id>-<slug>.md` excluded via `.git/info/exclude`; it contains provenance and
   research notes that must not leak into committed tests.

Deduplicate **before** fanning out — spawning two workers for one bug wastes a worktree and produces
duplicate tests.

## 5b. OOM attribution: distinguish algorithmic bugs from large working sets

For each OOM candidate:
1. Re-run with peak-RSS measurement and a Go heap profile.
2. Identify the triggering request and dominant retained/cumulative allocation paths.
3. Instrument the suspected internal work quantity (queue length, seen symbols, retained reference
   groups, instantiated symbol tables), not just elapsed time.
4. Build controlled inputs at `K` and `2K`. Quadratic work should grow near 4x; flat/linear synthetic
   behavior argues against a discrete complexity bug.
5. If a recent PR is suspected, apply its logic in an investigation worktree and compare the same
   counters before/after.

Classify the result explicitly:
- **algorithmic OOM** — super-linear retained work with a reproducible internal metric;
- **intrinsic materialized working set** — one checker/program legitimately retains a huge real type
  graph, with no controlled super-linear reproducer;
- **environmental large-project working set** — diffuse parse/bind/module/snapshot memory that only
  exceeds the CI ceiling.

Do not claim a safe fix for the latter two without a concrete behavior-preserving mechanism.

## 5a. De-dupe against already-fixed / in-flight fixes (do this before spending repro effort)

A run is pinned to whatever `main` was at run time, so a bug it reports may already be handled. Two
sub-cases, found two different ways:

- **`fixed_upstream` (merged after the run):** current `main` no longer has the bug. This is caught
  **authoritatively in the repro phase** — the worker reproduces at the run's base commit but not at
  current `main`, then finds the fixing PR (**minimal-repro-from-server-crash §6a**) and fills
  `fix_status=fixed_upstream`, `fixed_by_pr=#NNNN`. Cheap proactive pre-check here (optional):
  ```sh
  git log --oneline <run-base-sha>..origin/main -- <crashing-file>
  git log --oneline -S"<crashing-function>" <run-base-sha>..origin/main
  ```
  A hit whose subject ends `(#NNNN)` is the likely fix; verify with `gh pr view <NNNN>`.
- **`fix_in_flight` (open, unmerged PR):** current `main` still has the bug, so it **still
  reproduces** — the reproduce-on-main check will NOT catch it. Search open PRs by signature and scan
  each hit's diff for the crashing function/file:
  ```sh
  gh pr list --repo <current-upstream> --state open --search "<function or symptom keywords>"
  gh pr view <NNNN> --repo <current-upstream> --json files,title,url
  ```
  Record `fix_status=fix_in_flight`, `fixed_by_pr=#NNNN`.

**Orchestration rule:** a likely historical fix is not enough to skip verification. Use a lightweight
worker to prove the test/replay fails at the run base, passes current `main`, maps the first good
commit to the PR, and inspects whether that PR contains an adequate regression test. For
`fix_in_flight`, verify both the signature and test coverage; supply only the missing test when the
open PR's code already addresses the bug.

## 6. Common pitfalls

- Counting by repo or by message → massive over/under-count. Count by signature.
- Treating "undefined/unknown" as one bug (§1).
- Concluding "not reproducible / no bug" without trying `-race` (races) or repeated/full replay
  (OOM, resource pressure). Some repos genuinely do not reproduce locally; use the terminal
  `not-reproduced-after-exhaustion` status only with the evidence required below.
- Splitting one bug into several because line numbers drifted between repos — normalize them out.
- Using the post-migration `tsc/` paths against a legacy run-base checkout, or legacy root paths
  against the migrated repository — detect the layout per worktree.
- Declaring success because a fourslash test ran in milliseconds but actually skipped due to
  unavailable bundled files.
- Producing a test that only says "does not panic" while returning semantically degraded hover,
  signature, formatting, or navigation output.
- Using a real repository, generated artifact name, issue number, or `node_modules` in the committed
  repro. The test must be generic and self-contained; provenance belongs in the BUG document.

## 7. Completion contract and final report

Do not declare the run complete until:

- every tracking artifact is inventoried and attributed to one or more deduplicated bugs;
- every catch-all has been replayed or has a precise blocked reason;
- every live deterministic bug has a minimal generic test proven failing at the relevant unfixed
  revision and still failing on current `main`;
- every bug already fixed on current `main` has the fixing commit/PR and whether that PR contains a
  regression test;
- every race has race-detector evidence;
- every OOM is classified by measured scaling/heap evidence as algorithmic, intrinsic materialized
  working set, or environmental working set;
- all temporary instrumentation is removed and all worktrees/tests/BUG docs are durable.

Allowed terminal statuses:

| status | required evidence |
|---|---|
| `live-repro` | minimal self-contained test, failing on current `main`, with exact command |
| `fixed-upstream-with-test` | fails at run base, passes current, fixing PR identified and contains a test |
| `fixed-upstream-test-added` | same, but this workflow supplied the missing generic regression test |
| `fix-in-flight-covered` | open PR verified to address signature and contains an adequate test |
| `algorithmic-resource-repro` | deterministic white-box scaling test captures the internal blow-up |
| `intrinsic-working-set` | heap profile plus controlled scaling disproves a discrete super-linear bug |
| `environmental-working-set` | measured diffuse working set tied to environment ceiling |
| `not-reproduced-after-exhaustion` | full replay at run base/current, dependencies, buffer reconstruction, relevant race/resource attempts, and environment recorded |
| `blocked-artifact` | exact missing/corrupt/access-restricted evidence and attempted recovery |
| `known-open` | (pipeline §8.3) existing open issue for the `bug_id`, still reproducing at this run base |
| `regression` | (pipeline §8.3) previously fixed issue's signature reproduces again; live-repro evidence |

The final response reports: artifact count, distinct-bug count, one row per bug with all affected
repos, root cause, status, test/worktree or fixing PR, and a separate short list of anything still
actionable. Never report a repo count as a bug count.

---

## 8. Automated pipeline mode (one unattended run per report)

Use this mode when the skill runs as infrastructure: it is triggered once per new `[ServerErrors]`
report (after `typescript-error-deltas` finishes posting, or by manual backfill with a report URL)
and nobody is available to answer questions. Everything in §0–§7 still applies; this section only
overrides interaction, storage, and outputs.

### 8.1 Inputs and stage 0 (acquisition)

Input is one tracking-issue reference plus a run directory `$RUN` (and optionally per-worker
budgets). The production coordinator is `python3 tools/serverlog/service.py run <issue> --out $RUN`;
its acquisition-only entry point is `python3 tools/serverlog/fetch_run.py <issue> --out $RUN`.
`manifest.json`
replaces manual discovery for §0b. Its `groups[].repos[]` entries seed the
inventory, and `compiler.sha` is the run base. If the script exits `3`:
- `artifacts-expired` → record the whole run as `blocked-artifact`, write outputs (§8.4), stop;
- `incomplete` → continue with what is present; each missing pair is a `blocked-artifact` row.
Keep `$RUN/fetch.log` (it records every request, download, retry, and integrity failure, so a
bad fetch can be diagnosed). Copy any `WARNING`/`ERROR` lines into `summary.md`. A nonzero exit
other than `3` is a tooling failure: surface the log tail instead of reporting zero bugs.
If `compiler.resolution` is not `inferred-from-clone-time`, verify each candidate SHA (or the date
bound) at the run-base step and record which one reproduced.
Never replace an absent or invalid historical revision with local `HEAD`. Resolve a recorded SHA,
one unique candidate, or the clone-time bound; otherwise persist `blocked-run-base`, pause before
agent dispatch, and resume only after an explicit reviewed revision is supplied.

Record the issue body's `Timeout` / `Unknown failure` counts in the run summary. They are not
crash reports and are not triaged as bugs.

### 8.2 Overrides of the interactive contract

- **Never ask.** Where §0 would ask the user (access denied, missing artifacts, destructive or
  credentialed action), record a precise `blocked-*` status with the attempted recovery and move on.
- **No writes outside `$RUN`.** Worktrees go in `$RUN/wt/<bug_id>` (not `~/wt-*`); BUG docs go in
  `$RUN/bugs/<bug_id>/BUG.md`. Never commit, push, comment, or open issues/PRs. Publishing is a
  separate trusted step (§8.5) that consumes only the outputs below.
- **Durable, resumable state.** Persist the inventory and bug table as `$RUN/state.json` after every
  phase and every worker result. On restart, reuse finished rows and re-dispatch only rows that are
  not terminal.
- **Budgets.** Give each repro worker a wall-clock/effort budget. A worker that runs out returns
  `budget-exhausted` with its evidence so far. This is the only allowed *non-terminal* final status;
  it is resumable, never published as an issue, and listed as actionable in the run summary.
- **Bounded concurrency.** Keep the §5 rule: replay/race/OOM jobs run with limited parallelism so
  measurements stay valid.
- **Fresh current revision.** Before worker dispatch and independently before verifier dispatch,
  fetch and resolve the repository's remote default branch to an exact SHA. Persist that SHA and
  use revision-specific worktrees. Offline/local runs require an explicit reviewed
  `current_revision`; never silently label a stale checkout `HEAD` as current main.

### 8.3 Stable bug identity and cross-run deduplication

- `bug_id` = `sl-` + the first 12 hex digits of SHA-256 over the normalized §2 signature (top-K
  `pkg.Func` frames joined by `\n`; for recursion, the canonical cycle). For stackless classes, hash
  `<symptom_class>|<trigger_request>|<dominant hot path>` instead. Keep `aliases` when a later run
  shows two IDs are one bug.
- Before fan-out, search for prior reports of each ID in the current upstream (open **and** closed):
  `gh search issues --repo microsoft/TypeScript "serverlog-bug: <bug_id>" --include-prs`. Then:
  - **open issue** → do not reproduce from scratch. Mark `known-open`, add this run's occurrences to
    the proposed update, and only verify it still reproduces at the new run base;
  - **closed as fixed** but reproducing at this run base → `regression`; propose a new issue that
    links the old one;
  - otherwise proceed normally, including the §5a open-PR search.

### 8.4 Outputs (the publisher's only inputs)

- `$RUN/bugs.json` — one object per bug: every §4 column plus the §6b worker result fields
  (`root_cause`, `minimal_trigger`, `test_path`, `run_base_result`, `current_result`, `fix_status`,
  `fixed_by_pr`, `cleanup`), `bug_id`, `aliases`, `existing_issue`, and `status`.
- `$RUN/bugs/<bug_id>/test.patch` — `git diff` against current `main` containing **only** the generic
  test and its accepted baselines; `evidence/` holding the exact commands and trimmed logs for the
  run-base and current results; `issue.md` (§8.5) when the gate passes.
- `$RUN/summary.md` — artifact count, distinct-bug count, one row per bug, statuses, timeout counts,
  and anything still actionable (`budget-exhausted`, `blocked-*`). It is suitable to post as a
  single comment on the tracking issue.
- The production diagnostic artifact uploads only the manifest, fetch/service logs, durable state
  and reports, authenticated publication files, and coordinator-collected bounded triage/per-bug
  evidence. It excludes all `wt/` trees, downloaded/extracted acquisition trees, and raw agent
  workspaces. The portable publication artifact is attempted after successful digest emission even
  if diagnostic upload fails; failed triage cannot pass that gate.

### 8.5 Publication gate and proposed-issue body

Write `issue.md` only for `live-repro`, `algorithmic-resource-repro`, and `regression` rows that pass
all of these checks:
1. A **fresh, independent verifier** proposes structured direct test argv for the clean
   current-`main` and run-base worktrees. Its booleans are not authoritative. The host applies the
   exact authenticated patch bytes, validates the harness/package/selector against the declared
   test path, and executes both bounded commands inside required Linux bubblewrap isolation with
   networking disabled, an empty environment, isolated HOME/tmp/Go caches, only the exact
   worktree mounted read-only, a clean-revision module cache read-only, dedicated build/GOPATH
   caches read/write, and the Go toolchain read-only. The host populates the module cache from the
   unpatched revision through `proxy.golang.org` without inherited credentials or Git config.
   Missing sandbox support fails closed. Expected failures come from immutable raw-artifact hashes
   and host-normalized inventory signatures, never worker/verifier result fields; stackless or
   ambiguous evidence remains non-publishable. The host derives the outcome/signature booleans. A
   no-patch or unsupported plan remains non-publishable. Before dispatch,
   the coordinator captures trusted `.git` routing and linked-worktree metadata and denies the
   verifier write access to it. Afterwards the host restores any changed pointer without following
   it, validates the captured metadata, and first checks tracked plus ordinary untracked state with
   the explicit trusted Git directory/worktree. It preserves and rejects any such evidence. Only
   when that check is clean does it purge ignored generated output inside the validated assigned
   verifier worktree, then recheck all state including ignored entries. Any mismatch or leftover
   fails the gate regardless of the verifier's cleanup claim.
2. The test is generic. Grep the patch for every affected repo name, owner, artifact name, tracking
   issue number, and `node_modules`; any hit fails the gate.
3. No open issue or PR already covers the `bug_id` or signature (§8.3, §5a).

`fixed-upstream-test-added` rows produce a *test-only PR proposal* (the patch plus the fixing PR
reference) instead of an issue. All other statuses appear only in `summary.md`.

`issue.md` template (provenance belongs in the issue, never in the test):

````md
<!-- serverlog-bug: <bug_id> -->
**Title:** <Feature> crash: <short invariant violated> (e.g. "Formatting crash: token end past child end on unterminated JSX attribute")

### Summary
<one paragraph: the violated invariant and causal path from root_cause>

### Minimal repro
```ts
<minimal_trigger as a standalone snippet>
```
Request: `<trigger_request>` at <marker/position>.

### Regression test
<test path + command>; fails on `main` @ <sha> with:
```
<normalized signature / panic message>
```
<details><summary>Patch</summary>

```diff
<test.patch>
```
</details>

### Observed in
[ServerErrors] run <tracking issue link> (build <id>, compiler <run-base sha>): <N> repos, comments: <links>.

<sub>serverlog-bug: <bug_id></sub>
````

The hidden comment is for exact parsing. The visible `<sub>` footer is what `gh search` matches,
because GitHub search does not index HTML comments.

Publishing is **dry-run by default**: until enabled, the trusted publisher only writes the planned
creates and updates to `$RUN/publish-plan.json`. Once enabled, it creates or updates issues
idempotently by the hidden marker, adds new occurrences to existing issues as comments, and posts
`summary.md` once on the tracking issue. Marker discovery trusts only immutable author IDs for the
current publisher or explicitly configured historical publishers; matching attacker-authored text
cannot suppress, redirect, or trigger an edit.
Ordinary user tokens resolve the publisher through `GET /user`. The reviewed Actions workflow
supplies the fixed expected login `github-actions[bot]` for its installation token; the publisher
proves installation capability with `GET /installation/repositories`, resolves that fixed login
through `GET /users/github-actions[bot]`, checks immutable ID `41898282`, and validates the author
of every write response. An arbitrary caller-supplied bot login is never trusted without that
immutable lookup.

Production publication is a separate manual, protected-environment workflow. It consumes the
portable artifact from an explicitly identified successful triage run/attempt, requires the exact
reviewed publish-plan SHA-256 and repository confirmation, checks out the exact authenticated
source head SHA, verifies the bundle manifest and every referenced file, and never reruns triage.
It is triggered only by the `serverlog-publish` `repository_dispatch` event, which loads the
reviewed default-branch workflow; its payload must bind the source run/attempt, exact source event
(`issues` or `repository_dispatch`), default-branch ref and head SHA, both reviewed digests,
repository confirmation, and `apply: true`.
One repository-wide non-cancelling workflow concurrency group serializes all publication runs.
This global serialization applies only to publication; unrelated tracking issues may still be
triaged concurrently. The local filesystem lock only serializes processes sharing one run
directory, so direct multi-machine CLI publication is unsupported. Automated publication requires
the tracking and publication repositories to match. Older cross-repository reports remain
triageable, but require a separate manually reviewed, separately credentialed publication path.
The issue-triggered workflow remains read-only. Deploy
both workflows only on ephemeral single-use runners with no persistent home or credentials, Docker
socket, unrelated filesystem access, or unrestricted egress; command denylists are defense in
depth rather than a security boundary.

### 8.6 Completion in pipeline mode

§7 applies unchanged. `budget-exhausted` may remain only as a resumable, nonterminal pause; a run
containing it is not complete and must not publish that bug. A complete run has every row in a
terminal status, with `bugs.json`, `summary.md`, and the per-bug outputs consistent with
`state.json`, and all instrumentation removed from every worktree.
