# Shared Conventions

How the template and the repositories started from it share architecture, agent skills, and rules. The template is the upstream; every other repo is a downstream that takes only what applies to it. See [requirements](../product/requirements.md) for why.

[DotMCP development](https://github.com/atb00ker/dotmcp/tree/main/development) owns shared development preferences, agent routing and portable hooks. Keep this template responsible for runnable defaults, checks and local skills. When a guard changes, compare the rulebook hook with the copy here and rerun its tests before syncing downstream.

## Downstream Repositories

| Repo | Kind | Takes |
| --- | --- | --- |
| [host39/copilot](https://github.com/host39/copilot) | App (API, web, Tauri) | Everything shared |
| [atb00ker/rsauth](https://github.com/atb00ker/rsauth) | Rust library (`crates/`, no web app) | Rust, database, Markdown, and agent conventions; no web, contracts-app, or app-layout ones |
| [host39/taskies](https://github.com/host39/taskies) | App (API, web, MCP, Tauri) | Everything shared |

Add a row when a new repo starts from the template (`scripts/create-project.mjs`) or adopts its conventions.

## Shared vs Local

| Part | Shared (lives here, flows down) | Local (stays in the downstream repo) |
| --- | --- | --- |
| Layout and layering | `apps/` vs `packages/`, DDD layers, `boundaries.config.mjs` rules, ADR-001 to ADR-004 | Domain crates, the repo's own ADRs from 005 on |
| `.claude/rules/` | Rules that name no product: `no-backward-compat`, `code-quality`, `rust-imports`, `import-paths`, `structured-logging`, `parallel-db-reads`, `postgres-column-alignment`, `markdown-*`, `model-routing`, `migrations`, `rsauth` | Sections that name the product's own types, tables, or promises (for example rsauth's "Generic Names Only" and "Facade Surface") |
| `.claude/skills/` | `agent-workflows`, `feature-conductor`, `version-bump`, `brand-kit`, `code-quality` (with `naming.md`, `cleanup.md`, `examples/`), `security-check`, plus the app skills (`add-domain`, `architecture`, `api-response-patterns`, `bruno-tests`, `dotted-error-messages`, `undraw-illustrations`) for app repos | Skills about one product's content or domain |
| Tooling | `Makefile` targets, `scripts/lint-rust-imports.sh`, `scripts/boundaries.mjs`, Biome, markdownlint, CI job layout | Extra jobs and scripts the product needs |
| Identity | Nothing: `docs/brand`, `docs/product`, and the README header are per repo | Brand kit, product docs, `LICENSE` choice |

A downstream copy of a shared file differs from the template in names only (`rustinit` becomes the repo's name, and examples use the repo's own types). Anything else that differs is either a local section or an improvement waiting to move upstream.

## Moving a Change Upstream

1. **Spot it.** A change in a downstream repo touches a shared file from the table above, or adds something another repo would want.
2. **Classify it.** Shared when it names no product and another downstream repo would follow it as written. Local when it depends on the product's domain, users, or promises. Split a mixed change: the general part goes up, the product's example stays down.
3. **Generalize it.** Rewrite examples with the template's neutral names (`widgets`, `RustInit`) and the template's paths.
4. **Land it here** in one PR that says where it came from, and add a row to [changes.md](./changes.md).

## Taking a Change Downstream

1. **Pick repos.** Read the change's row in `changes.md` and the Downstream Repositories table: a web convention does not go to a library.
2. **Merge per file, never copy whole files.** Apply the template diff with the repo's names. Keep every local section; when a downstream file has drifted, apply the change by hand where its words fit.
3. **Check** with the repo's own `make check` (or its CI), so nothing local broke.
4. **Record** the downstream PR in the change's row. A repo that does not need the change gets "not applicable" with a reason, so nobody asks again.

There is no automation on purpose: the requirements leave the mechanism open, the repos have drifted in naming and paths, and a person or agent reading the diff keeps local work safe. Revisit when there are more than a handful of downstream repos.

## Finding Drift

From a workspace with the template and a downstream repo side by side, diff a shared file with the names swapped:

```bash
diff <(sed 's/copilot/rustinit/g' ../copilot/.claude/skills/code-quality/naming.md) .claude/skills/code-quality/naming.md
```

Lines that differ in more than names are candidates for this process.
