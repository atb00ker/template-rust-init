# Shared Conventions

Start at the [workspace guide](../../CLAUDE.md). The [DotMCP working agreement](https://github.com/atb00ker/dotmcp/blob/main/development/CLAUDE.md) routes agents to shared guidance. This template supplies the runnable workspace and its implementation details. See the [template requirements](../product/requirements.md).

## Where a Change Belongs

| Owner | Material |
| --- | --- |
| [DotMCP development](https://github.com/atb00ker/dotmcp/tree/main/development) | Issue triage, planning, model selection, platform scope, compatibility, quality, security, verification strategy, PRs and cleanup |
| RustInit | Crate boundaries, local commands, SQLx procedures, DTO generation, web conventions, SDK integration, CI, Docker image and generator |
| Target project | Domain behavior, integration contracts, brand assets, release state, supported platforms, active work and project decisions |

Maintain shared policy in DotMCP. Link to the applicable page from the local guide when a workspace-specific procedure needs it. Keep the template's path rules and skills focused on actual files, commands and architecture. Use [project notes](https://github.com/atb00ker/dotmcp/blob/main/development/projects/README.md) for private scope decisions. Keep private instructions and credentials out of public files.

## Downstream Repositories

| Repo | Kind | Applicable Template Changes |
| --- | --- | --- |
| [host39/taskies](https://github.com/host39/taskies), [host39/milestones](https://github.com/host39/milestones), [host39/habits](https://github.com/host39/habits) | API, web, Tauri | Shared app patterns with their own integration boundaries |
| [host39/headquarter](https://github.com/host39/headquarter) | API, web, device agent | Shared app patterns, checks for the agent builds |
| [host39/copilot](https://github.com/host39/copilot) | API, web, Tauri | App architecture, checks and platform tooling in use |
| [host39/chisel](https://github.com/host39/chisel), [host39/homebeats](https://github.com/host39/homebeats), [host39/fileso](https://github.com/host39/fileso), [host39/inkspace](https://github.com/host39/inkspace), [host39/networthdb](https://github.com/host39/networthdb) | API, web | Generated from the template, all changes apply |
| [atb00ker/proton-pack](https://github.com/atb00ker/proton-pack) | API, OpenWrt package | Shared HTTP layer and checks |
| [host39/sshable](https://github.com/host39/sshable) | Tauri desktop app | Checks, guards and guidance |
| [host39/rolodex](https://github.com/host39/rolodex), [atb00ker/palladium](https://github.com/atb00ker/palladium), [host39/ztnet](https://github.com/host39/ztnet) | Own layout | Checks, guards and guidance |
| [atb00ker/rsauth](https://github.com/atb00ker/rsauth) | Rust library | Applicable Rust, database and Markdown conventions |

Record participating projects when they adopt the template. Use [the change log](changes.md) for the origin, applicability and adoption status of each change. Historical entries document earlier decisions. The current workspace guide lists active guidance.

See the [shared rules and skills rollout](changes.md#shared-rules-and-skills-rollout) for adoption and verification across the downstream repositories.

## Applying a Shared Change

1. Identify the reusable part of an improvement. Change shared policy in DotMCP, or generalize a RustInit implementation using neutral names and paths.
2. For template updates, run the affected local checks. Generate a fresh project with and without `--no-native` when changing what new repositories inherit. Check links, commands and local skill references in both outputs.
3. For each authorized downstream update, review the per-file diff and preserve its product rules, data, hooks and local edits. When retiring a duplicated rule or skill, retain unique project requirements and update its callers.
4. Verify with the target's own checks. Record the PR or the reason a change does not apply.

## Executable Guards

The [DotMCP hooks](https://github.com/atb00ker/dotmcp/tree/main/development/hooks) have executable copies here so Git protections work locally in generated projects. With both repositories checked out side by side, compare them from the template root.

```sh
cmp ../dotmcp/development/hooks/pre-push .husky/pre-push
cmp ../dotmcp/development/hooks/delete-merged-branch scripts/delete-merged-branch
```

Review differences before syncing. Run DotMCP's hook tests when the guards change. Preserve the target's existing hook chain.
