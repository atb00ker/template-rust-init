# Shared Conventions

Start at the [workspace guide](../../CLAUDE.md). The [development working agreement](../../.claude/DEVELOPMENT.md) routes agents to shared guidance. This template supplies the runnable workspace and its implementation details. See the [template requirements](../product/requirements.md).

## Where a Change Belongs

| Owner | Material |
| --- | --- |
| [Development guide](../../.claude/DEVELOPMENT.md) and its skills | Issue triage, planning, model selection, platform scope, compatibility, quality, security, verification strategy, PRs and cleanup |
| RustInit | Crate boundaries, local commands, SQLx procedures, DTO generation, web conventions, SDK integration, CI, Docker image and generator |
| Target project | Domain behavior, integration contracts, brand assets, release state, supported platforms, active work and project decisions |

The shared policy is a local copy that generated projects take along. [Its record](../../.claude/DOTMCP.md) says where it comes from and how it is refreshed. Link to the applicable page from the local guide when a workspace-specific procedure needs it. Keep the template's path rules and skills focused on actual files, commands and architecture. Keep private instructions and credentials out of public files.

## Where the Template Applies

RustInit is a template for end-user applications with a back end and a front end. Those applications keep its layout, so a person who knows one of them finds the same things in the same place in the others.

| Path | Material |
| --- | --- |
| `apps/api`, with its `Dockerfile` | The server |
| `apps/web` | The web app |
| `apps/dca`, `apps/apk` | The desktop and Android shells |
| `apps/mcp` and other runnable apps | One folder each |
| `packages/native` | Code the shells share |
| `packages/<name>` | Shared crates and npm packages, which never depend on an app |
| `deploy/` | The Compose setup of a self-hosted server, when the application ships one. The `docker-compose.yml` at the root is for development |
| `.github/workflows/native.yml` | Builds of the shells |

Other repositories choose the layout that fits what they are. Give them the checks, guards and guidance, never the folders for their own sake.

- **Library.** RSAuth is a Cargo workspace with its crates in `crates/` and one facade crate as the public surface. It has no `apps/` or `deploy/`.
- **Desktop tool.** SSHable and Palladium keep runnable parts in `apps/` and shared code in `packages/`, without an API server or a database.
- **Service without a web app.** Proton Pack uses the server's layers and leaves the web app and the database out.
- **Vendored upstream app.** ZTNET keeps the upstream Android app whole in `apps/apk`, with its own build, so that upstream releases still apply.
- **Trusted client.** Rolodex keeps the template's server layers and adds a Python client in `apps/client`, because only the client may hold the key.

A repository that deviates writes down its layout and the reason in its own guide, and enforces the boundaries between its parts with a check where one is possible.

## Downstream Repositories

| Repo | Kind | Applicable Template Changes |
| --- | --- | --- |
| [host39/taskies](https://github.com/host39/taskies), [host39/milestones](https://github.com/host39/milestones), [host39/habits](https://github.com/host39/habits) | API, web, Tauri | Shared app patterns with their own integration boundaries |
| [host39/headquarter](https://github.com/host39/headquarter) | API, web, device agent | Shared app patterns, checks for the agent builds |
| [host39/copilot](https://github.com/host39/copilot) | API, web, Tauri | App architecture, checks and platform tooling in use |
| [host39/chisel](https://github.com/host39/chisel), [host39/homebeats](https://github.com/host39/homebeats), [host39/fileso](https://github.com/host39/fileso), [host39/inkspace](https://github.com/host39/inkspace), [host39/networthdb](https://github.com/host39/networthdb) | API, web | Generated from the template, all changes apply |
| [atb00ker/proton-pack](https://github.com/atb00ker/proton-pack) | API, OpenWrt package | Shared HTTP layer and checks |
| [host39/sshable](https://github.com/host39/sshable) | Tauri desktop app | Checks, guards and guidance |
| [host39/rolodex](https://github.com/host39/rolodex) | API, web, Python client | Shared server layers, checks, guards and guidance |
| [atb00ker/palladium](https://github.com/atb00ker/palladium), [host39/ztnet](https://github.com/host39/ztnet) | Own layout | Checks, guards and guidance |
| [atb00ker/rsauth](https://github.com/atb00ker/rsauth) | Rust library | Applicable Rust, database and Markdown conventions |

Record participating projects when they adopt the template. Use [the change log](changes.md) for the origin, applicability and adoption status of each change. Historical entries document earlier decisions. The current workspace guide lists active guidance.

See the [shared rules and skills rollout](changes.md#shared-rules-and-skills-rollout) for adoption and verification across the downstream repositories.

## Applying a Shared Change

1. Identify the reusable part of an improvement. Refresh the shared policy as [its record](../../.claude/DOTMCP.md) describes, or generalize a RustInit implementation using neutral names and paths.
2. For template updates, run the affected local checks. Generate a fresh project with and without `--no-native` when changing what new repositories inherit. Check links, commands and local skill references in both outputs.
3. For each authorized downstream update, review the per-file diff and preserve its product rules, data, hooks and local edits. When retiring a duplicated rule or skill, retain unique project requirements and update its callers.
4. Verify with the target's own checks. Record the PR or the reason a change does not apply.

## Executable Guards

The [push hook](../../.husky/pre-push) and the [branch deletion helper](../../scripts/delete-merged-branch) protect the default branch, and generated projects take them along. The [branch protection guide](../../.claude/shared/HOOKS.md) explains both. Test the guards when they change. Preserve the target's existing hook chain.
