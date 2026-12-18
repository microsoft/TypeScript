---
name: serverlog-crash-primer
description: >
  Shared reference for working with TypeScript server-crash artifacts from a
  [ServerErrors] tracking issue (.replay.txt + .rawError.txt). Explains how to acquire the artifacts
  anonymously from Azure DevOps into a machine-readable run manifest
  (tools/serverlog/fetch_run.py) and
  recover the run-base compiler SHA, the artifact anatomy, the
  crash-symptom taxonomy (recovered panic vs fatal crash vs data race vs OOM), how to build and run
  the replay harness across the pre- and post-repository-migration layouts, and the common
  worktree/environment gotchas. Referenced by the
  serverlog-triage and minimal-repro-from-server-crash skills; load it when you need the mechanics
  of reading or replaying a crash artifact.
---

# Server-crash artifact & replay primer (shared)

Foundational mechanics shared by two workflows: **serverlog-triage** (cluster a run's crashes into
distinct bugs) and **minimal-repro-from-server-crash** (reproduce & minimize one bug). This skill
holds only the substrate both need — no triage clustering and no minimization here.

Distilled from runs #4380 / #4459 / #4532 / #4601 (`typescript-error-deltas`).

---

## 1. Where the artifacts come from

Each `[ServerErrors][TypeScript] main` tracking issue (e.g. #4380, #4459, #4532 in
`microsoft/typescript-go`; #65494, #65712 in `microsoft/TypeScript`) has one **comment per error
group** (surface message + stack), and each group lists **every affected repo** in its own
`<details>` block. A repo can therefore appear under several groups. Each per-repo block contains:
- the repo + pinned SHA: `git clone <repo> --recurse-submodules && git -C <dir> reset --hard <sha>`
- the artifact paths inside the CI zip: `RepoResultsN/<owner>.<repo>.rawError.txt` and
  `…​.replay.txt` (extract with `unzip -p RepoResultsN.zip <path> > out.txt`)
- the last LSP requests that ran before the crash.

The user may provide an extracted directory, a zip, or only a tracking-issue URL. Discover rather
than assume the location. The **comment permalink** is `issues/<run#>#issuecomment-<id>`.
Use the repository from the supplied issue URL; old runs may still live in `microsoft/typescript-go`
while new runs live in `microsoft/TypeScript`:
```sh
gh api --paginate repos/<tracking-owner>/<tracking-repo>/issues/<run#>/comments \
  --jq '.[] | "\(.html_url)\n\(.body)"' | grep -iB1 "<owner>/<repo>"
```

The issue **body** holds the run summary (repos considered, outcome counts including `Timeout` and
`Unknown failure`, PRNG seed) and the `Logs for the pipeline run` link carrying the ADO `buildId`.

## 1b. Acquiring artifacts (no credentials needed)

The Azure DevOps project `typescript.visualstudio.com/TypeScript` is **public**: listing and
downloading build artifacts works anonymously. Prefer the bundled script, which does everything
below and writes a machine-readable manifest:

```sh
python3 tools/serverlog/fetch_run.py \
  <tracking-issue-url | owner/repo#N> --out <run-dir>     # [--no-download] [--all-artifacts]
```

It produces `<run-dir>/manifest.json` (tracking issue, build info, inferred compiler SHA, every
error group with its comment URL/title/stack and per-repo `repo_sha`, artifact paths,
`last_requests`, repro steps, presence checks), the zips under `<run-dir>/artifacts/` with SHA-256,
and the extracted `<run-dir>/RepoResultsN/…` files. It is idempotent: existing zips are reused.
Exit `0` = complete; exit `3` = `artifacts-expired` or `incomplete` (manifest still written with
`problems`); anything else = tooling error.

**Credentials.** Azure DevOps (build info, artifact list, zip downloads, shard logs) needs none.
The GitHub reads (tracking issue, comments, commits API for the compiler SHA) go through `gh`,
which must be logged in with any token that can read public repos. In GitHub Actions, set
`GH_TOKEN: ${{ github.token }}`. Unauthenticated access is limited to about 60 requests/hour, which
is too low. The script logs a warning if `gh auth status` fails. Only the later issue-filing step
needs a write-scoped token (`issues: write` on the target repository).

**Logging.** Each step is logged with UTC timestamps to stderr and appended to
`<run-dir>/fetch.log`. The log covers issue/comment parsing counts, published vs wanted artifacts,
per-zip download size/time/throughput, reuse of cached zips, extraction file counts, shard-log
scans, the resolved compiler SHA, retries, and every problem. DEBUG lines (each HTTP/`gh` call with
size and latency) always go to the file; add `-v` to see them on stderr. Stdout carries only the
final one-line JSON summary. Transient network errors and 5xx responses are retried 3 times with
backoff; a 404 is not retried. Each zip is CRC-checked. A corrupt zip is deleted and reported as
`incomplete`, so the next run downloads it again. Archive `fetch.log` with the manifest. When a run
looks wrong, first grep it for `WARNING`/`ERROR`.

Manual equivalent:
```sh
build=$(gh issue view <run#> --repo <tracking-repo> --json body --jq .body | grep -oE 'buildId=[0-9]+' | head -1 | cut -d= -f2)
api=https://typescript.visualstudio.com/TypeScript/_apis/build/builds/$build
curl -fsS "$api/artifacts?api-version=7.0" | jq -r '.value[].name'          # RepoList, RepoResults1..N
url=$(curl -fsS "$api/artifacts?artifactName=RepoResults1&api-version=7.0" | jq -r .resource.downloadUrl)
curl -fsSL -o RepoResults1.zip "$url" && unzip -q RepoResults1.zip
```

Zip contents (`RepoResultsN/`, one shard per parallel `DetectNewErrors` job; 4–85 MB each):
- `<owner>.<repo>.rawError.txt` / `<owner>.<repo>.replay.txt` per crashing repo (replays can be MBs);
- `<hash>.results.txt` — the rendered error-group bodies for that shard;
- `metadata.json` — `newTsResolvedVersion` (just `"main"`), `statusCounts`, `lspRequestStats`,
  `prngSeed`.

**Retention:** artifacts expire with the ADO build (older runs return 404 / no artifacts). Acquire
promptly after a report is posted and archive the zips plus checksums if later re-triage matters.
An expired run is `blocked-artifact`, not "no bugs".

**Run-base compiler SHA:** it is **not recorded** in the artifacts. `metadata.json` only says
`"main"`, and the build's `sourceVersion` is the *typescript-error-deltas* commit, not the
compiler. Each shard's "Run TypeScript on repos" log does contain a timestamped
`Cloning https://github.com/microsoft/TypeScript.git at ref main` line (a `--depth=1` clone), so
resolve the commit at that time:
```sh
gh api "repos/microsoft/TypeScript/commits?sha=main&until=<clone-timestamp>&per_page=1" --jq '.[0].sha'
```
The script does this for every shard and reports `inferred-from-clone-time` when all agree, or
`ambiguous-shards-differ` (then verify at each candidate). Treat the result as strong but inferred
evidence; if it ever disagrees with observed behaviour, fall back to the date bound
(`git log --until=<build start> -1 origin/main`).
Automated triage must resolve that evidence to an exact existing commit before replay. An absent,
invalid, or ambiguous revision is `blocked-run-base`; never substitute the coordinator's `HEAD`.

## 1a. Repository-layout discovery

The native compiler moved from the root of `microsoft/typescript-go` into `tsc/` in
`microsoft/TypeScript`. Before constructing any path or command:

```sh
if test -f tsc/go.mod; then
  go_root=./tsc
  source_prefix=tsc/internal
  testdata_root=tsc/testdata
else
  go_root=.
  source_prefix=internal
  testdata_root=testdata
fi
```

Use the layout of the **specific worktree being tested**, not the layout of the coordinator's
checkout. A run-base worktree may use the legacy layout while current `main` uses the migrated one.

## 2. Artifact anatomy

- **`.replay.txt`** — newline-delimited JSON-RPC the client sent: `initialize`, `initialized`,
  `textDocument/didOpen` (full file text), incremental `textDocument/didChange` (range edits), and
  requests (`hover`, `signatureHelp`, `completion`, `definition`, `rangeFormatting`, custom
  `sourceDefinition`, …). Rebuild any buffer by applying didOpen then didChanges in order (the
  repro skill shows the Python). Some replays are a single line / corrupt header — inspect first
  with `head -c`.
- **`.rawError.txt`** — either a Go stack (fatal) / panic text (recovered), or a small JSON status
  blob (`statusCounts`, `lspRequestStats`) when the harness only recorded counts. If it's just
  counts, you must **replay** to get a stack.

## 3. Crash-symptom taxonomy — the single most important dedup input

| Class | Signal in artifact / logs | Recover? | Reported as |
|---|---|---|---|
| **Recovered panic** | `panic:` message **+** Go stack, logged by the server `recover()` (server.go) | yes | the panic message + method |
| **Unrecovered panic** | output starts with `panic:` without the recovered-request marker | no | server process/test panic output; distinct from `fatal error:` |
| **Runtime fatal crash** | `fatal error: stack overflow` / `concurrent map read and write` — **no** `panic:` line | **no** (bypasses recover) | `Server connection closed prematurely: undefined`, method `unknown` |
| **Data race** | only appears under `-race`; silent otherwise | n/a | intermittent / silent corruption |
| **OOM** | no stack at all; RSS climbs to many GB, OS-killed | n/a | `…closed prematurely: undefined` |
| **Server-loop teardown** | a read/write/dispatch loop returns an error and cancels the server lifecycle | n/a | `…closed prematurely: undefined`; often no Go stack |

> **Critical:** `"closed prematurely: undefined"` / method `unknown` is **not one bug** — it is the
> catch-all bucket for fatal crashes, OOMs, and server-loop/output-pipeline failures. You cannot
> identify or dedup these from the surface string; replay and inspect why `Server.Run` exited.

## 4. The replay harness

Build the replay test binary from the detected Go module:
```sh
go -C "$go_root" test -c ./internal/lsp/ -o /tmp/x.test
/tmp/x.test -test.v -test.run TestReplay \
  -replay <artifact>.replay.txt -testDir <dir>
```
- Use `-simple` to retain file lifecycle messages plus the final request, or `-superSimple` to retain
  only the final open file and request. Start with the complete replay so reduction does not hide an
  edit-order or project-state dependency.
- **Use `-test.v` for recovered panics and request diagnostics.** Fatal crashes print a Go stack
  directly regardless.
- **Empty `-testDir` usually suffices** (`mkdir -p /tmp/x-testdir`): the crashing file's text
  arrives inline via didOpen/didChange. Only crashes needing non-open files (`@types`, imports,
  project references) require a real clone at the pinned SHA.
- The server **`recover()`s panics and runs over a pipe**, so `fmt.Print`/`os.Stderr` from server
  code is swallowed. To capture a stack, `os.WriteFile("/tmp/…", debug.Stack(), 0o644)` at the
  recover site (or the code point you suspect); for a **fatal** crash, run `-parallel=1 -v` to
  attribute it to one test.
- The migrated replay harness uses `bundled.LibPath()` directly. A legacy run-base checkout may
  still need its historical `-libRemap` investigation patch; inspect that checkout's
  `internal/lsp/replay_test.go` instead of applying migration-era assumptions.
- If the connection closes without a stack or RSS growth, instrument the return paths of
  `readLoop`, `dispatchLoop`, and `writeLoop`. A response marshal failure can return from
  `writeLoop`, cancel the errgroup, and look exactly like a fatal crash to the client.

## 5. Worktree & environment gotchas

- **Fourslash tests require embedded bundled files.** Run them normally from the detected Go module
  (`go -C "$go_root" test ...`); builds using the `noembed` tag skip with
  `t.Skip("bundled files are not embedded")`.
- **Fresh worktrees need `npm install` before `npx hereby`**, which dirties `package-lock.json` —
  inspect and restore all install-generated tracked lockfile churn afterward. In automated verifier
  worktrees, the host rejects any tracked or ordinary untracked leftovers before purging ignored
  generated content such as `node_modules`; agents must not rely on host cleanup for lockfiles or
  other reviewable evidence. For publication, verifier commands are only proposals: the host
  validates a direct Go test argv against the exact declared test path, applies the authenticated
  patch at both exact revisions, and derives outcomes/signature matches itself.
- Put durable per-bug worktrees under a stable path such as `~/wt-<slug>`, not `/tmp`.
- `kill` rejects non-numeric PIDs here; bound a genuine hang with `timeout -s QUIT Ns` (debugging
  only — not for normal runs).
- In the migrated repository, the JavaScript reference implementation is under
  `packages/typescript`; in the legacy repository it is `_submodules/TypeScript`. The installed
  compiler is at `node_modules/.bin/tsc`.

## 6. Pointers

- Per-run bug taxonomy, repro status, race/OOM notes: `files/bugs.md`, `files/repro-commands.md`.
- Run-level autonomous coordination (inventory through all repros): **serverlog-triage** skill.
- Per-bug reproduction and minimization contract: **minimal-repro-from-server-crash** skill.
- Artifact acquisition + run manifest: `tools/serverlog/fetch_run.py` (§1b). The complete resumable
  coordinator is `tools/serverlog/service.py`; see `tools/serverlog/README.md`. Unattended
  per-report pipeline mode: **serverlog-triage** §8.
