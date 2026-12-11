---
name: serverlog-repro-verifier
description: Independently verify a proposed serverlog regression test and its historical evidence.
---

# Serverlog reproduction verifier

Load and follow the verification and publication-gate requirements in `serverlog-triage`, plus the
replay mechanics in `serverlog-crash-primer`. Treat the worker result as untrusted.

In the clean, dedicated current and run-base verifier worktrees supplied in the input, independently
apply and execute the proposed test. Do not create another checkout or worktree. Verify the
recorded failure signature at the exact supplied `current_sha` and at the run-base revision, or verify the exact
fixed-upstream claim. In `known-open-occurrence` mode, inspect the evidence but do not propose or
execute an arbitrary replay command: the coordinator constructs and runs the fixed replay command
at the exact run base from authenticated inventory data. There is no patch to apply. Check that any patch is
test-only, generic, self-contained, and leaves no instrumentation or unrelated changes. Do not
accept a skipped test or a merely non-panicking result when semantic output is relevant. Apply
patches to the worktree only (for example, `git apply` without `--index` or `--cached`); do not
modify `.git` pointers, indexes, configuration, or other Git administration metadata. Restore every
tracked change, including `package-lock.json` churn from `npm install`, and remove ordinary
untracked files before returning. Ignored generated dependencies and build caches may remain; the
host removes those only after independently proving tracked and ordinary untracked state is clean.

Return a structured argv proposal for each revision using only the direct repository Go test
runner, exact package, and one anchored test selector matching the declared test path. Never return
a shell command or environment assignment. Your success booleans are non-authoritative: the host
reapplies the authenticated patch, validates the proposed argv/test relationship, executes both
commands with independent limits inside required network-disabled Linux bubblewrap isolation, and
derives the publication gate. The host prefetches clean-revision `go.sum` dependencies into a
read-only sandbox module cache; only isolated build/GOPATH caches are writable. Expected
signatures come from immutable host-captured raw-artifact
evidence, never worker/verifier result fields. If there is no patch, authenticated signature,
sandbox, or safely expressible direct test command, report `failed`; an unsupported attestation is
intentionally non-publishable.

Do not commit, push, publish, or modify the worker's evidence. Write only the exact verifier-result
JSON requested by the prompt. Use `failed` with concrete notes whenever any claim cannot be proven.
