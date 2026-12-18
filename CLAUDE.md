# CLAUDE.md

Monorepo starter: Rust (axum) API + Rsbuild/React web on clean/DDD layering. Health-check endpoints only; the structure is the product.

## Shared Working Agreement

Read the [DotMCP development working agreement](https://github.com/atb00ker/dotmcp/blob/main/development/CLAUDE.md) for delivery preferences and load only the linked skills relevant to the task. Use this checkout for commands, product requirements and path-specific rules. DotMCP is private. If you lack access, use these local instructions and an exported brief supplied by the owner.

Plan substantial work first. Keep one named worker per major workstream, at most two concurrently. Test locally, integrate related changes into one reviewable PR and verify the merged tree before cleanup. Never delete main or the default branch. The Husky pre-push hook guards remote deletions. Use `scripts/delete-merged-branch` for local branches merged by ancestry. Confirm the remote default with `git remote set-head origin --auto` after a default branch change.

## Commands

Run these yourself from the repo root to verify work:

| Command | Checks |
| --- | --- |
| `make lint` | rustfmt, Clippy (`-D warnings`), Rust import paths, Biome, markdownlint |
| `make type-check` | `cargo check` (all targets, all features) + `tsc` |
| `make test` | `cargo test --workspace` + TypeScript tests |
| `make boundaries` | Crate dependency rules in `boundaries.config.mjs` |
| `make contracts` | Regenerates `packages/contracts/ts/generated/` after contract changes |
| `make check` | format + lint + type-check + test + boundaries |
| `make test-db` | Tests marked `#[ignore]` that need Postgres |
| `make test-bruno` | Bruno API tests (needs Postgres; starts the API when it is not running) |
| `make native-check` | rustfmt, Clippy, tests of the Tauri apps and `packages/native` (needs WebKitGTK; `apps/dap/README.md`) |
| `make desktop` / `make apk` | Build the Linux `.deb` and AppImage / the Android debug APK |

Use focused checks during development. Run `make check` once on the integrated change before pushing. Use disposable infrastructure for database tests. If a check needs infrastructure that is not running (Postgres for `test-db` / `test-bruno`), say so instead of skipping it silently.

**User-only** (these start Docker, change the database, or delete data): give the user the command instead of running it.

| Command | Purpose |
| --- | --- |
| `make setup` | Install, copy env, start Postgres, migrate, seed |
| `make dev` / `make dev-api` | Start Postgres and run the apps |
| `make migrate` | Apply migrations + readonly role grants |
| `make seed` | Apply local SQL seed (`packages/database/seed/local/`) |
| `make clean` | Remove build output, dependencies, and the database volume |

After bumping `@biomejs/biome` in the catalog, run `pnpm biome migrate --write` if Biome reports deprecated configuration fields. Keep the local `$schema` path (`node_modules/@biomejs/biome/configuration_schema.json`) in `biome.json` files.

## Package Map

| Path | Role |
| --- | --- |
| `apps/api` | axum HTTP adapter: composition root (`helpers/bootstrap.rs`), OpenAPI routes, HTTP `server` and its `migrate` command |
| `apps/web` | Rsbuild + React Router SPA; the UI every Tauri app loads |
| `apps/dap` | Tauri 2 shell for Linux, Windows, macOS: config, capabilities, icons, and `src/` at the folder root (no `src-tauri`) |
| `apps/apk` | Tauri 2 shell for Android; `tauri android init` writes `gen/android` on the first `make apk` |
| `apps/ios` | Tauri 2 shell for iOS (builds only on macOS; CI checks that it compiles) |
| `packages/native` | Shared Rust for the Tauri shells (commands, setup); root of their own Cargo workspace, checked with `make native-check` |
| `packages/core` | Domain entities, services, repository traits (ports), `DomainError` |
| `packages/database` | Postgres pool, env parsing, sqlx migrations, seed, repository implementations, `migrate` and `seed` binaries |
| `packages/contracts` | Shared DTOs: Rust structs (source of truth, OpenAPI schemas) + generated TS types + Zod schemas |
| `packages/middleware` | CORS, auth guard (real authentication comes from rsauth: [ADR-005](./docs/adr/005-authentication-with-rsauth.md)), error handler, request id, request logger, `JsonBody` extractor |
| `packages/logger` | tracing subscriber setup |

## Non-Negotiables

- Domain logic lives in `rustinit-core`; sqlx adapters in `rustinit-database`. No domain logic in repositories or handlers.
- `rustinit-core` must not depend on `axum`, `sqlx`, `utoipa`, contracts, database, middleware, logger, or apps (`make boundaries`).
- Services fail with `DomainError` variants carrying human-readable messages; HTTP mapping lives in `rustinit-middleware` (`HttpError`). Infrastructure failures use `DomainError::internal("<dotted.key>", error)`.
- Wire services in the composition root (`ApiContext::create` / `create_app`), store them in `AppState`, and never construct repositories in handlers.
- Contracts are for the API and the web app; core does not depend on contracts. After changing a contract struct, run `make contracts` and update the Zod schema in `packages/contracts/ts/index.ts` (it must `satisfies` the generated type).
- `apps/web` only imports `@rustinit/contracts` and talks to the API over HTTP.
- `apps/` holds only runnable apps, one folder per platform; shared code lives in `packages/`, and packages never depend on apps (`make boundaries`). Tauri shells keep their files at the folder root: no `src-tauri`.
- Log with `tracing` macros and dotted keys; no `println!` / `eprintln!` / `dbg!` (Clippy denies them) and no `console.*` outside `apps/web/src/logging.ts` (Biome denies it).
- TypeScript uses alias imports only (no `./` or `../`); Rust uses `crate::` paths (no `super::` outside test modules).
- No backward compatibility before `1.0.0` (`no-backward-compat`): migrations may be edited or reset until then, and the developer controls configured database changes (`migrations`). The deployed server checks and applies pending versions by default. See [homelab deployment](./docs/deployment-container.md).
- Dev uses `apps/api/.env.local` (API port **3000**); the web dev server runs on **4000**.

## Where to Look

- Architecture and domain workflow: [docs/adr/001-domain-driven-design.md](./docs/adr/001-domain-driven-design.md)
- Rust stack decisions: [docs/adr/003-rust-backend-stack.md](./docs/adr/003-rust-backend-stack.md)
- Contracts and TypeScript bindings: [docs/adr/004-contracts-and-type-sharing.md](./docs/adr/004-contracts-and-type-sharing.md)
- Migrations and seed: [docs/adr/002-database-migrations-and-seed.md](./docs/adr/002-database-migrations-and-seed.md)
- Authentication with rsauth: [docs/adr/005-authentication-with-rsauth.md](./docs/adr/005-authentication-with-rsauth.md)
- Environment variables: [docs/env.md](./docs/env.md)
- Shared vs local conventions, moving a change upstream or to other repos: [docs/template/README.md](./docs/template/README.md) (log each one in `docs/template/changes.md`)
- Dependency boundaries: [boundaries.config.mjs](./boundaries.config.mjs)

## Claude Code

| Kind | Location |
| --- | --- |
| Rules | `.claude/rules/*.md`, loaded by path |
| Skills | `.claude/skills/`: `/add-domain`, `/architecture`, `/api-response-patterns`, `/bruno-tests`, `/dotted-error-messages`, `/undraw-illustrations`, `/brand-kit`, `/code-quality`, `/security-check`, `/agent-workflows`, `/feature-conductor`, `/version-bump` |
| Hooks | `.claude/hooks/deny-migration-edits.py`: paused until `1.0.0` (not wired in `.claude/settings.json`); the `version-bump` skill turns it back on |
| Permissions | `.claude/settings.json`: checks pre-allowed; infrastructure and database commands ask first |

Use the matching local skills when adding domains, API routes, Bruno tests or reviewing layer boundaries. Apply `agent-workflows` and `feature-conductor` to substantial work. Select a capable model by risk, delegate whole outcomes and preserve the shared build cache. Dotted keys belong in logs and infrastructure errors. Keep client messages human-readable.

## Project Rules

| Rule | Topic |
| --- | --- |
| `import-paths` | TypeScript alias imports; no `./` or `../` |
| `rust-imports` | `crate::` paths; no `super::` outside test modules |
| `no-backward-compat` | Always loaded: no backward compatibility, shims, or fallbacks before `1.0.0` |
| `code-quality` | Always loaded: the quality bar and core naming; detail in `.claude/skills/code-quality/` |
| `migrations` | Edit or reset migrations until `1.0.0`, immutable after. Use disposable migration tests |
| `postgres-column-alignment` | Column order in `CREATE TABLE` for row alignment |
| `structured-logging` | Dotted keys for tracing logs and infrastructure errors |
| `markdown-title-case` | Title case for Markdown headings |
| `markdown-tables` | Compact Markdown tables: `\| --- \|` separators, no column padding |
| `document-titles` | `RustInit \| <Action>` via `PageTitle` |
| `shared-css-styles` | Shared Tailwind classes in `main.css`, not TS exports |
| `parallel-db-reads` | Parallel SELECTs outside transactions, bounded by the pool |
| `model-routing` | Free fixes first, the Rust compile and lint loop on a small model, Cargo habits that avoid rebuilds |
| `homelab` | PostgreSQL, Docker, HTTP behind a reverse proxy and startup migrations |
| `rsauth` | Sign-in, sessions, and roles come from rsauth; no auth code from scratch |
