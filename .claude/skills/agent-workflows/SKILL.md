---
name: agent-workflows
description: Coordinate agents, resumable work, risk review, verification and CI costs across one delivery.
---

# Agent Workflows

Use the [working agreement](https://github.com/atb00ker/dotmcp/blob/main/development/CLAUDE.md) for owner preferences. This skill describes how to apply it locally.

## Work Ownership

- Make a short dependency-ordered plan before substantial work. Compare the issue, comments and linked decisions with the current default branch and existing PRs. Use the existing roadmap or task. Skip later, blocked and human-blocked work. Only the owner lifts a human block.
- Delegate a substantial outcome to one named worker and reuse it through corrections. At most two concurrent worker streams. Give each disjoint file ownership, fixed interfaces, acceptance, a testing budget and a stop condition. Use the [feature conductor](../feature-conductor/SKILL.md) for routing.
- Keep one shared Cargo build slot. A worker can handle client work or read-only review while the other compiles. Keep one integration owner and one push per verified candidate. Local commits or a saved patch preserve progress without starting CI for every substep.
- Use the interactive question tool when a material decision or new authority is needed. Continue independent work. Respect explicit pauses. At handoff save branch, base, tree, worker state, checks, PR and next action under How to Resume. Verify an interrupted command before repeating it.

## Review and Ship

- Run a focused test during development and review the diff. Batch related low-risk changes and their review. For authentication, tenant boundaries, credentials, migrations, concurrency, protocols and external requests use independent correctness and security review. Apply the [security skill](../security-check/SKILL.md). Verify findings before fixes.
- Run applicable local gates on the integrated candidate before pushing. Use disposable fixtures for database work. Report unrun checks. Never hide an error, weaken an assertion or skip a required check.
- Merge only when authorized, after verifying the tested head, base, required checks and combined tree. Verify the result on the default branch and update the issue. Remove only confirmed merged feature branches with a lease on the verified remote tip. Never delete main or the default branch. Keep releases and history rewrites under explicit owner control.

## CI

Use the smallest runner that reliably fits the work. Keep API changes out of browser and native builds when the contract is unchanged. Shared or unknown changes need broader checks. Use lockfile caches, minimal permissions and superseded-run cancellation. Diagnose the first failed step. Retry only a transient failed job. A repeated timeout needs a measured fix.
