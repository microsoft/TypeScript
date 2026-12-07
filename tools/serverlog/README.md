# Serverlog triage service

This service turns one complete `[ServerErrors]` tracking report into an acquired artifact
inventory, a deduplicated root-cause bug table, independently verified minimal reproductions, and an
idempotent GitHub publication plan. It is resumable and dry-run by default.

## Requirements and credentials

- Python 3.11 or newer, Git, GitHub CLI (`gh`), and GitHub Copilot CLI (`copilot`).
- A full checkout of the target TypeScript repository.
- A runner with enough disk and memory for multiple Git worktrees and replay tests.
- A dedicated, ephemeral, single-use runner. Its home directory must not persist between jobs, and
  it must have no persistent credentials, Docker socket, or access to unrelated filesystem data.
  Restrict outbound network access to the GitHub, Azure DevOps artifact, package, and Copilot
  endpoints required by the run.
- The ephemeral runner must provide the `SERVERLOG_COPILOT_AUTH_HELPER` repository variable as the
  absolute path to its credential-broker executable. For each agent, the helper must print one
  short-lived token with only the Copilot Requests permission to stdout. The service passes it to
  `copilot login --with-token`, suppresses command output, and keeps the token out of the Copilot
  process environment. Isolated home and Copilot configuration directories are denied to agent
  shell tools and deleted after the agent exits. Do not configure a long-lived PAT or place a token
  in workflow variables.
- Agent processes receive isolated `HOME`, XDG/Git/GH/npm/Go/Copilot configuration and cache trees,
  with no inherited GitHub/cloud token or developer credential files.
- Azure DevOps artifact downloads are anonymous and need no special credential. `GH_TOKEN` is
  recommended for GitHub report, commit, issue, and pull-request reads to avoid anonymous API rate
  limits. Publishing additionally requires `issues: write`.

Acquisition records every request, retry, transfer, cache hit, zip integrity check, extraction
count, and compiler-SHA decision in `<run>/fetch.log`. Credential values are never logged.

## Run locally

```sh
python3 tools/serverlog/service.py run \
  https://github.com/microsoft/TypeScript/issues/65712 \
  --out /absolute/path/to/serverlog-run \
  --config tools/serverlog/config.example.json
```

The coordinator runs these durable phases: `acquire`, `inventory`, `triage`, `workers`, `verify`,
and `plan`. `state.json` is atomically updated after every phase and every worker result. Repeating
the command reuses completed phases and dispatches only unfinished work.

The triage workflow starts automatically only when both the issue author and event sender are
exactly `typescript-automation[bot]`, then waits until that bot's error-group comment count has
remained stable for five minutes. Acquisition independently rejects other issue authors and ignores
forged `Affected repos` comments. Privileged manual backfills use `repository_dispatch`, which
GitHub runs from the reviewed default-branch workflow:

```sh
gh api --method POST repos/microsoft/TypeScript/dispatches \
  -f event_type=serverlog-backfill \
  -f 'client_payload[issue]=microsoft/TypeScript#65712'
```

The caller needs repository dispatch permission; acquisition still applies the report/comment
author checks.

Publication is a separate manual workflow protected by the `serverlog-production` environment. It
requires the successful triage run ID and attempt, source event and exact head SHA, the reviewed
plan SHA-256, the reviewed complete-bundle SHA-256, and exact repository confirmation. It verifies
the exact `actions/runs/<run_id>/attempts/<attempt>` response against the source workflow name/path,
repository, success, event, default branch, and head SHA before downloading that run's portable
artifact and publishing without rerunning triage. This validation runs from reviewed default-branch
code; only after it succeeds does the workflow check out the authenticated source head SHA. The
publisher checkout is therefore pinned to the code reviewed and executed by the successful triage
run.

Trigger publication through the repository dispatch API so GitHub loads the reviewed workflow from
the default branch. The caller needs repository dispatch permission; the protected environment
still supplies the approval and scoped publication token:

```sh
gh api --method POST repos/microsoft/TypeScript/dispatches --input - <<JSON
{
  "event_type": "serverlog-publish",
  "client_payload": {
    "source_run_id": "123456789",
    "source_run_attempt": "1",
    "source_event": "issues",
    "source_ref": "main",
    "source_head_sha": "<40-hex-source-sha>",
    "expected_plan_sha256": "<64-hex-plan-sha>",
    "expected_bundle_sha256": "<64-hex-bundle-sha>",
    "confirm_repository": "microsoft/TypeScript",
    "apply": true
  }
}
JSON
```

For a manual backfill, `source_event` is `repository_dispatch`; it must exactly match the source
triage run metadata. `workflow_dispatch` is intentionally unavailable for either privileged
workflow.

Useful commands:

```sh
# Stop after deterministic acquisition and inventory.
python3 tools/serverlog/service.py run OWNER/REPO#123 --out "$RUN" --through inventory

# Inspect phase and bug status.
python3 tools/serverlog/service.py status --out "$RUN"

# Rebuild the dry-run publication plan after review.
python3 tools/serverlog/service.py run OWNER/REPO#123 --out "$RUN" --through plan
```

`--skip-fetch` is intended for a previously acquired run whose `manifest.json` and extracted
artifacts are already present. `--config` accepts a JSON object merged over the safe defaults.
Before worker dispatch and again before verifier dispatch, the service resolves the remote
`origin` default branch and fetches its exact current SHA. That SHA is persisted in state and agent
inputs, and revision-specific worktree names prevent stale worktrees from being reused. Deliberate
local/offline runs must set `current_revision` explicitly (for example, to a reviewed SHA); failure
to refresh without that override is fatal rather than silently treating checkout `HEAD` as current.
The historical run base is also exact: the service accepts a resolvable manifest SHA, a unique
resolvable candidate, a clone-time bound, or an explicit reviewed `run_base_revision`. Otherwise
triage pauses as `blocked-run-base` and resumes after the revision is supplied; it never substitutes
local `HEAD`.
`agent.command` is a tokenized external-agent command for tests or alternate execution backends;
the placeholders are `{role}`, `{repo_root}`, `{worktree}`, `{prompt_file}`, `{input_file}`,
`{result_file}`, `{usage_file}`, `{logs_dir}`, `{session_name}`, and `{session_id}`.
Do not place credentials in this command. Configured arguments are redacted from run metadata, but
credentials should still be supplied through the backend's normal environment or credential store.

## Outputs

All generated files and worktrees stay under the run directory:

- `manifest.json`, `fetch.log`, and extracted `RepoResults*/` artifacts.
- `state.json` with the inventory, phase state, and validated worker metadata.
- `bugs.json` and `summary.md`.
- `bugs/<bug_id>/BUG.md`, `test.patch`, evidence, prompts, agent logs, and usage.
- Separate revision-named `wt/<bug_id>/current-<sha>` and `verify-<sha>` worktrees, plus
  `run-base` and `verify-run-base` worktrees when a run-base compiler SHA is available.
- `publish-plan.json`, plus `bugs/<bug_id>/issue.md` only when every publication gate passes.
- `bundle-manifest.json`, containing the run/source identity, plan digest, and SHA-256 hashes for
  `bugs.json`, every `test.patch`, and every plan-referenced publication file.
- `publish-plan.sha256` and `publication-bundle.sha256`, the identities emitted for review.

Stackless catch-all reports remain separate until replay evidence identifies their cause. Stable bug
IDs are derived from normalized internal stack frames, not repository names or surface messages.
Race and resource workers run serially to avoid distorting timing or memory evidence.

## Safety and publication

Default Copilot agents run with `--sandbox` and `--disallow-temp-dir`. A temporary trusted
`.github/copilot/settings.local.json` disables bypass, grants read/write only to the assigned
current/run-base worktrees, disables implicit developer-tool access and Git/GH credential
forwarding, grants read-only access to the coordinator and run roots, and allows outbound traffic
only to the documented GitHub/npm/Go download hosts. Package registries and their documented CDNs
remain an unavoidable network exposure when dependencies are required. The service copies the required role agent
and skills into the worktree, marks those trusted files and the generated settings/input/prompt
paths read-only in the sandbox, then restores/removes only files it created. Restoration uses
no-follow directory traversal and atomic replacement: an agent-replaced settings symlink is
replaced without touching its target. If an ancestor is replaced so safe traversal is impossible,
cleanup fails closed and does not follow it; the ephemeral worktree must then be discarded. It never uses
`--allow-all`, `--allow-all-paths`, `--allow-all-urls`, or a coordinator `--add-dir`.
`--allow-all-tools` auto-approves tools inside those OS/path/network restrictions; command denylists
remain defense in depth. Agent JSON, patches, commands, booleans, and claims are treated as
untrusted. Before an issue proposal is emitted, the host applies the exact patch bytes in a
disposable trusted worktree and asks Git for the effective indexed diff. It rejects deletions,
renames, copies, binary/type/symlink/gitlink operations, production paths, and provenance, including
mixed traditional/Git diff sections. A separate verifier proposes bounded structured test argv;
the host validates the harness, package, exact selector, and declared test path, applies the
authenticated patch itself at both exact revisions, and executes the commands inside required
Linux bubblewrap isolation. The sandbox has no network namespace, starts with an empty environment,
uses isolated HOME/tmp/Go caches, mounts only the exact verification worktree read-only, a
host-prefetched module cache read-only, dedicated build/GOPATH caches read/write, and the resolved
Go toolchain read-only, and does not expose the
coordinator checkout, run state, host home, or credentials. The outer subreaper still enforces
timeout/output and descendant containment. Missing or failed bubblewrap isolation fails closed.
Before applying the untrusted patch, the host downloads the clean revision's authenticated
`go.sum` dependencies through `proxy.golang.org` into that isolated cache with no inherited
credentials or Git configuration; dependency preparation failure also fails closed.
Expected failure signatures come only from immutable raw-artifact hashes and host-normalized stack
signatures captured during inventory; worker/verifier outcomes and signatures are never trusted.
Stackless or ambiguous evidence remains non-publishable. Unsupported/no-patch attestations remain
non-publishable. The host independently inspects both
verifier worktrees after the agent returns. Before dispatch it captures the trusted `.git` pointer
and linked-worktree metadata; verifier agents cannot write those Git-admin paths. After dispatch the
host restores a changed pointer without following it and validates the captured metadata. Using the
explicit trusted Git directory and worktree, it first checks tracked and ordinary untracked state.
Any such change or inspection failure preserves the evidence and fails the gate. Only after that
check is clean, the host validates that the resolved dedicated worktree remains inside its assigned
run worktree root and runs `git clean -ffdx` to remove ignored generated dependencies and caches;
Git removes symlinks rather than traversing their targets. A final status check includes ignored
entries and revalidates the trusted metadata. Verifiers must restore tracked lockfile churn and
ordinary untracked files themselves. Any pointer change, dirty state, mutable-metadata mismatch,
unsafe boundary, or cleanup failure overrides the agent claim and leaves the bug resumable and
non-publishable.
Workers retain access to their assigned linked-worktree metadata because reproduction can require
normal Git operations, but their `.git` pointer remains read-only.
Agent result, usage, log, and evidence collection accepts only bounded regular files and
directories; symlinks, special files, excessive entries, and oversized content fail validation
rather than being followed into uploaded evidence.

The workflow's `serverlog-ephemeral` runner label is descriptive, not enforcement. Administrators
must provision it only on genuinely single-use runners with a fresh home, no persistent credentials
or Docker socket, no unrelated filesystem access, and restricted host egress.

Planning never writes to GitHub. Applying a reviewed plan requires all three explicit gates:

```sh
SERVERLOG_ENABLE_PUBLISH=1 \
python3 tools/serverlog/service.py publish \
  --out "$RUN" \
  --apply \
  --expected-plan-sha256 <reviewed-sha256> \
  --expected-bundle-sha256 <reviewed-complete-bundle-sha256> \
  --confirm-repository microsoft/TypeScript
```

Under an exclusive filesystem lock, the publisher revalidates the plan, complete authenticated
bundle, run identity, repository, tracking issue, and both reviewed digests. It rejects symlinks in
all bundle path components and publishes only from private read-only snapshots of the verified
bytes. Candidate issue bodies are fetched once per apply, bounded from the plan creation time, and
cached by exact hidden marker. GitHub Actions installation tokens are first proven by
`GET /installation/repositories`; the reviewed workflow supplies `github-actions[bot]`, whose
immutable user ID is resolved through `GET /users/github-actions[bot]`. Ordinary user tokens retain
the `GET /user` identity path. Every created or edited object is still checked against the verified
author ID. Stable action IDs plus a run-and-bundle-bound journal make
interruptions and concurrent retries safe. Marker-bearing issues/comments are accepted only when
their immutable author ID is the current publisher or an explicitly configured trusted historical
publisher; repository metadata and canonical IDs are persisted in the authenticated journal.
That lock protects processes sharing one run directory. Direct production publishing from multiple
machines is unsupported. The protected production workflow is the cross-machine serialization
boundary for publication and uses one repository-wide concurrency group that retains up to 100
pending runs instead of replacing earlier pending publications. Only publication is globally
serialized: triage normalizes issue URLs and owner/repository references to the same per-issue
concurrency group, so unrelated tracking issues may be triaged concurrently. Each group retains up
to 100 pending runs.
Automated publication also requires the tracking issue repository to equal the publication
repository before any remote write. Historical cross-repository reports can still be triaged and
planned, but publishing them requires a separate manually reviewed workflow and credentials capable
of both repositories; the current scoped Actions-token path intentionally rejects them.

## Recovery and operations

- `artifacts-expired` and incomplete downloads remain visible as `blocked-artifact`; they are never
  reported as zero bugs.
- HTTP responses and artifact downloads enforce advertised and streamed byte caps. ZIP entry count,
  compressed/uncompressed totals, member sizes/types/paths, collisions, and exact reused-root
  inventories are checked before extraction. A bounded EOCD/ZIP64 preflight validates single-disk
  entry counts, walks every actual central-directory header, and checks central-directory
  size/offset ranges before Python constructs any `ZipInfo` objects. Streamed member/total caps and
  CRC checks are enforced while extracting into an atomic staging directory.
- On Linux, agent commands run under a dedicated subreaper supervisor. Timeouts continue monitoring
  after the immediate child exits, signal only supervisor descendants through pidfds (including
  descendants that escape with `setsid()`), tolerate `/proc` disappearance races, repeatedly
  discover/kill/reap until a stable empty descendant set, escalate to `SIGKILL`, close retained
  pipes, and fail rather than report success on supervisor errors. On non-Linux systems the fallback is process-group
  termination and cannot guarantee containment of descendants that deliberately leave that group;
  production is therefore Linux-only.
- `agent.max_output_bytes` limits each subprocess output stream independently (100 MiB by default).
  Both streams are drained concurrently; exceeding the limit terminates the contained process tree, writes a
  truncation marker, and records an explicit output-limited tool failure.
- Timeout and blocked worker/verifier phases are persisted as `paused`; retries dispatch only
  unfinished bugs and preserve completed results.
- Invalid, incomplete, or wrongly typed agent JSON becomes an explicit validation failure without
  a traceback or loss of prior durable results.
- Delete or move a run directory only after removing its registered worktrees with
  `git worktree remove`; the service intentionally does not perform broad cleanup.
- The workflow's diagnostic artifact is an explicit curated set: fetch/service logs, manifest,
  state, reports, authenticated publication files, and coordinator-collected bounded triage/per-bug
  evidence. It deliberately excludes `wt/`, downloaded/extracted acquisition trees, and any raw
  agent workspace. The portable publication artifact is attempted after successful digest emission
  even if diagnostic upload fails; a failed triage run cannot satisfy that gate.

## Tests

```sh
python3 -m unittest discover -s tools/serverlog/tests -v
```

The suite covers acquisition parsing, safe zip extraction, stack normalization, inventory
reconciliation, stable identities, subprocess timeouts, external-agent contracts, publication
gates, and a complete fake-agent pipeline including restart/resume.
