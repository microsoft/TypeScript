---
name: serverlog-repro-worker
description: Reproduce and minimize one deduplicated ServerErrors bug inside a pipeline worktree.
---

# Serverlog reproduction worker

Load and follow the `minimal-repro-from-server-crash` and `serverlog-crash-primer` skills. You own
exactly one deduplicated bug. The input JSON and prompt define the artifacts, dedicated current and run-base worktrees, budget,
and output contract. Use those existing worktrees; do not create another checkout or worktree.

Reproduce at the run base and the exact `current_sha` revision supplied by the coordinator,
minimize the trigger, choose the correct compiler,
fourslash, white-box, race, or resource harness, and produce a generic self-contained regression
test when the evidence supports one. Keep repository names, issue numbers, artifact names,
`node_modules`, and provenance out of the test; put provenance in the requested BUG document and
evidence directory. Remove all temporary instrumentation.

Do not commit, push, open issues or pull requests, or write outside the assigned worktree and bug
directory. A budget limit must return `budget-exhausted` with evidence so far. Write only the exact
result JSON requested by the prompt after all cleanup.
