<!-- markdownlint-disable MD033 MD041 -->

<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo/svg/rustinit-lockup-white.svg" />
    <img src="docs/brand/logo/svg/rustinit-lockup.svg" width="480" alt="Rust Initialization" />
  </picture>
</h1>

[![Rust](https://img.shields.io/badge/Rust-2024-000000?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![axum](https://img.shields.io/badge/axum-0.8-6E4A7E)](https://github.com/tokio-rs/axum)
[![sqlx](https://img.shields.io/badge/sqlx-Postgres-336791?logo=postgresql&logoColor=white)](https://github.com/launchbadge/sqlx)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![pnpm](https://img.shields.io/badge/pnpm-10-f69220?logo=pnpm&logoColor=white)](https://pnpm.io/)
[![Biome](https://img.shields.io/badge/Biome-2.6-60A5FA?logo=biome&logoColor=white)](https://biomejs.dev/)
[![Docker](https://img.shields.io/badge/Docker-Postgres-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-lightgrey)](./LICENSE)

</div>

A monorepo starter for full-stack projects: a Rust API and a React web app on top of shared packages that follow a clean / domain-driven architecture. It ships with health-check endpoints only: a clean starting point rather than a specific product.

---

## Prerequisites

- Rust stable (see `rust-toolchain.toml`; rustup installs it on first build)
- Node.js 22 (see `.nvmrc`) and pnpm 10
- Docker (for the local Postgres database)
- Make (optional, recommended)
- Optional: [`watchexec`](https://github.com/watchexec/watchexec) (`cargo install --locked watchexec-cli`) to restart the API on change

---

## Quick Start

```bash
make setup          # install, copy .env.local files, start Postgres, migrate + seed
make dev            # Postgres, API on :3000 + web on :4000
```

The API applies pending PostgreSQL migrations before listening. For manual deployment, see [migration settings](./docs/deployment-container.md#migrations).

Open <http://localhost:4000>. The home page calls the API's `/health` endpoint and shows its status. In `local`, the OpenAPI document is at <http://localhost:3000/doc> and Swagger UI at <http://localhost:3000/ui>.

For a single app:

```bash
make dev-api        # starts Postgres, API only on :3000
make dev-web        # web only on :4000
```

---

## Make Commands

| Command | Description |
| --- | --- |
| `make install` | Install pnpm and Cargo dependencies |
| `make update` | Update dependencies within semver ranges |
| `make update-latest` | Update pnpm dependencies to latest stable; bump Cargo versions in `Cargo.toml` by hand |
| `make setup` | Install, copy env, start DB, migrate, seed |
| `make dev` | Start Postgres, then run API + web in parallel |
| `make dev-api` | Start Postgres, then run the API only |
| `make dev-web` | Run the web dev server only |
| `make migrate` | Apply migrations and optional readonly grants |
| `make seed` | Apply local SQL seed files |
| `make migrations` | Scaffold a migration pair (`name=create_widgets`) |
| `make contracts` | Regenerate TypeScript bindings from the Rust contracts |
| `pnpm db:stop` / `pnpm db:reset` | Stop or reset the Postgres container |
| `make test` | Rust and TypeScript unit tests |
| `make check` | Format, lint, type-check, run unit tests, and check dependency boundaries |
| `make audit` | Dependency advisories, licenses, and sources by `deny.toml`, plus `pnpm audit --prod` (needs [cargo-deny](https://github.com/EmbarkStudios/cargo-deny) and the network; the Security workflow runs the same) |
| `make build` | Release binaries + production web bundle |
| `make clean` | Wipe build output, dependencies, and the database volume |

Use `make help` to list targets available in this checkout, including optional native builds when present. The individual app READMEs cover their build prerequisites.

After `make update` or `make update-latest`, run `make check` to catch breaking changes. New versions do not wait before `1.0.0`; [dependency updates](./docs/dependency-updates.md) says how the wait comes back.

See [local checks](CLAUDE.md#local-checks) for Postgres and Bruno integration tests.

---

## Bootstrapping a New Project

Generate into a fresh directory. The following example creates the API and web workspace. For an existing repository, compare the generated files and import only the changes needed for the current task.

```bash
node scripts/create-project.mjs ../my-app \
  --name my-app \
  --title "My App" --no-native
```

Run the generator from a Git checkout. It copies tracked working-tree files and excludes local credentials, Git metadata, symlinks, installed dependencies and build output. It rewrites the following names.

- `@rustinit/` npm scope -> `@my-app/` (or `--scope`)
- `rustinit-` crate names -> `my-app-` and `rustinit_` crate paths -> `my_app_`
- `rustinit` database and package name -> `my_app`
- `RustInit` display name -> the `--title` value
- `app.rustinit` Tauri identifier -> `app.myapp` (letters and digits only, as Android requires)
- `https://api.example.com` in the release CSP of the Tauri apps -> the `--api-origin` value, which must be an HTTPS origin. Development builds keep `http://localhost:3000` (`devCsp`). The flag is required unless `--no-native` leaves the apps out

It leaves out what belongs to the template itself: `docs/brand` (the RustInit brand kit), `docs/product` (the template's own idea and requirements), `docs/template` (the list of repos that share its conventions), `BRANDING.md`, and the bootstrap script. The README starts with a plain title; add the project's own brand kit under `docs/brand/`. `LICENSE` is copied unchanged.

Pass `--no-native` for an API and web only project: it leaves out `apps/dca`, `apps/apk`, `packages/native`, `native.mk`, and the `native.yml` workflow (run `make install` afterwards to refresh `pnpm-lock.yaml`).
Pass `--skip-git-init` to keep your own git setup.

Pass `--auth` to generate RSAuth sign-in, sign-out, and account recovery. See the [accounts guide](./docs/accounts.md) for deployment settings and conformance.

### Optional Native Shells

Omitting `--no-native` includes the following Tauri workspace. Use [DotMCP platform guidance](https://github.com/atb00ker/dotmcp/blob/main/development/rules/PLATFORMS.md) to decide which clients belong in the project.

| Path | Package | Responsibility |
| --- | --- | --- |
| `apps/dca` | `rustinit-dca` + `@rustinit/dca` | Tauri 2 shell for Linux, Windows, macOS ([README](./apps/dca/README.md)) |
| `apps/apk` | `rustinit-apk` + `@rustinit/apk` | Tauri 2 shell for Android ([README](./apps/apk/README.md)) |
| `packages/native` | `rustinit-native` | Shared Rust for the Tauri shells; root of their own Cargo workspace ([README](./packages/native/README.md)) |

| Command | Purpose |
| --- | --- |
| `make desktop` | Linux desktop app (`.deb`, AppImage) into `packages/native/target/release/bundle/` (needs WebKitGTK) |
| `make apk` | Android debug APK (needs the Android SDK, the NDK in `NDK_HOME`, and Java 21) |
| `make native-check` | rustfmt, Clippy, and tests of the Tauri apps and `packages/native` |
| `make dev-desktop` | Web dev server (:4000) plus the desktop app around it |

---

## Package Map

| Path | Package | Responsibility |
| --- | --- | --- |
| `apps/api` | `rustinit-api` | axum HTTP server, composition root, OpenAPI routes and manual migration command |
| `apps/web` | `@rustinit/web` | Rsbuild and React Router SPA |
| `packages/core` | `rustinit-core` | Domain entities, services, ports, shared errors and types |
| `packages/database` | `rustinit-database` | Postgres pool, env, migrations, seed, sqlx repositories |
| `packages/middleware` | `rustinit-middleware` | CORS, auth guard (real authentication: rsauth, [ADR-005](./docs/adr/005-authentication-with-rsauth.md)), error handler, request id, request logger |
| `packages/logger` | `rustinit-logger` | tracing subscriber (readable locally, JSON elsewhere) |
| `packages/contracts` | `rustinit-contracts` + `@rustinit/contracts` | Shared DTOs: OpenAPI schemas, TypeScript bindings, Zod schemas |

---

## Environment Variables

See [docs/env.md](./docs/env.md) for the full reference. `make setup` copies `apps/api/.env.sample` to `apps/api/.env.local` and `apps/web/.env.example` to `apps/web/.env.local`.

---

## Documentation

- **Architecture**: [docs/adr/001-domain-driven-design.md](./docs/adr/001-domain-driven-design.md) (layering, dependency rules, adding a domain end to end)
- **Rust backend stack**: [docs/adr/003-rust-backend-stack.md](./docs/adr/003-rust-backend-stack.md)
- **Contracts shared with the web app**: [docs/adr/004-contracts-and-type-sharing.md](./docs/adr/004-contracts-and-type-sharing.md)
- **Migrations and seed**: [docs/adr/002-database-migrations-and-seed.md](./docs/adr/002-database-migrations-and-seed.md)
- **Authentication**: [docs/adr/005-authentication-with-rsauth.md](./docs/adr/005-authentication-with-rsauth.md) (use rsauth, never hand-rolled auth)
- **Environment variables**: [docs/env.md](./docs/env.md)
- **OpenAPI / Swagger**: [docs/openapi.md](./docs/openapi.md)
- [Deploy the API container](./docs/deployment-container.md) with PostgreSQL and a reverse proxy for TLS
- **Shared conventions** (what flows from this template to other repos, and how): [docs/template/README.md](./docs/template/README.md)
- **Product**: [idea](./docs/product/idea.md), [requirements](./docs/product/requirements.md)
- **Brand and logo**: [docs/brand/README.md](./docs/brand/README.md)
- [Agent instructions](./CLAUDE.md) for local commands, hooks, path rules and the shared DotMCP working agreement

---

## License

[PolyForm Noncommercial License 1.0.0](./LICENSE). Noncommercial use, changes, and redistribution are allowed as long as the license terms and the `Required Notice` line travel with the code. Commercial use needs a separate license from the copyright holder.

Projects created with `scripts/create-project.mjs` copy this `LICENSE`; replace it if a new project needs different terms.

See [BRANDING.md](BRANDING.md) for logo and icon reuse, including in forks.
