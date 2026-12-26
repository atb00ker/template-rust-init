# ADR-005: Authentication With rsauth

## Status

Accepted

## Context

Many projects built from this template need people to sign in, keep sessions, and hold roles. Projects generated without accounts keep the starter's `TokenVerifier` port and its no-op and rejecting adapters. The opt-in account setup provides the shared RSAuth wiring and screens.

Authentication is security sensitive and easy to get subtly wrong: password storage, session tokens, lockout, rate limits, provider token checks, and role checks all need care. When each project writes its own, the code drifts between projects, and a fix in one never reaches the others.

[rsauth](https://github.com/atb00ker/rsauth) is our shared authentication and authorization library, and it targets the same stack as this template: sqlx and Postgres, an optional axum adapter with routes, a guard layer, and extractors, utoipa OpenAPI routes, its own `auth` schema and migrations, and the `@rsauth/contracts` TypeScript package for the web app. Its workspace pins the same external crate versions as this template.

## Decision

When a project built from this template needs authentication or authorization, it uses rsauth. It does not implement password handling, session tokens, sign-in providers, account administration, or role checks itself. The `--auth` option generates the adapter, first-run setup, sign-in, sign-out, and shared recovery. The [accounts guide](https://github.com/atb00ker/template-rust-init/blob/main/docs/accounts.md) covers configuration and adoption.

The server, browser contracts, and vault client use the same verified RSAuth tag or immutable commit.

### Why rsauth

- One place for security fixes and new sign-in methods: OPAQUE passwords (the server never sees the password), Microsoft Entra ID, OpenID Connect providers (Google, Authelia, and others), and passwordless email codes, chosen at startup. RSAuth also owns two-factor authentication, passkeys, and all recovery policy.
- Opaque bearer session tokens stored only as hashes, so sessions are revocable at once and need no signing keys.
- Account lockout, per-IP failure limits, and rate limits on the public routes, with trusted-proxy handling.
- Roles (`administrator`, `manager`, `user`), account administration, first-run setup, self-signup with approval, and password recovery by email.
- The same sqlx, Postgres, axum, and utoipa stack and crate versions as the template, so Cargo builds one copy of each.

### Integration Rules

- Projects that add rsauth run `rsauth::migrate` before application migrations in the shared migration path used at startup and by manual commands. When `AUTO_MIGRATE=false`, verify both schemas at startup without changing them ([ADR-002](./002-database-migrations-and-seed.md)).
- **Users.** Application tables reference `auth.users (id)`. Projects keep no user table of their own.
- **One adapter.** All rsauth usage outside the composition root stays in one adapter module in `packages/middleware`. It maps rsauth's `AuthError` into the project's `HttpError` (and into `DomainError` where a service needs it) and turns rsauth's caller into the project's own caller type, so handlers never name rsauth types. Core and domain code do not import rsauth ([ADR-001](./001-domain-driven-design.md)).
- **Routes and guard.** Projects mount rsauth's axum router under `/api`, exposing `/api/auth/*` and `/api/admin/*`. Put rsauth's guard in front of their protected routes. They do not wrap rsauth in a `TokenVerifier` adapter: the guard already reloads the account on every request, so disabled accounts and revoked sessions lose access at once, and it carries roles, which a bearer-token check does not. The template's `auth` middleware and `TokenVerifier` port are replaced by rsauth in such a project.
- **Web app.** The web app uses `@rsauth/contracts` for types, Zod schemas, route paths, and error codes ([ADR-004](./004-contracts-and-type-sharing.md)). It does not copy rsauth's DTOs into the project's own contracts.
- **Tests.** Tests use rsauth's `testing` feature (the real services, router, and guard on in-memory fakes), so they need no database. The generated project conformance check also exercises the real pinned provider with disposable PostgreSQL and SMTP, alongside the plain starter.

The step-by-step wiring lives in rsauth's [integration guide](https://github.com/atb00ker/rsauth/blob/main/docs/integration.md); projects follow it rather than a copy in this repository.

## Consequences

### Positive

- Security fixes and new sign-in methods land once and reach every project with a version bump.
- Projects write far less code, and none of it is security-critical credential handling.
- Roles, error codes, and the auth screens' API behave the same in every project.

### Negative

- Projects depend on rsauth's release cadence and follow its upgrade steps ([CHANGELOG](https://github.com/atb00ker/rsauth/blob/main/CHANGELOG.md)) when they move to a new tag.
- The database holds an extra `auth` schema with its own migration history.
- Some sign-in methods (Microsoft, OpenID Connect, SMTP) build aws-lc-rs, which needs a C compiler in every build image.

### Neutral

- Only generated projects that choose accounts receive the RSAuth dependency and account modules.
- A project that needs a method rsauth lacks adds it to rsauth, not to the project.

## Alternatives Considered

| Alternative | Why rejected |
| --- | --- |
| Authentication built in each project | Duplicated, security-sensitive code that drifts; fixes do not reach other projects |
| A hosted identity provider only, with no local accounts | Not every deployment has one, self-hosted projects need local accounts, and roles and administration would still be per project; rsauth already accepts Microsoft and OpenID Connect providers when one exists |
| Other Rust auth crates | None covers sign-in, sessions, lockout, roles, and administration on sqlx, Postgres, and axum with matching versions and a typed web package; adapting one would be its own project |
| Wrap rsauth in a `TokenVerifier` adapter behind the template's `auth` middleware | Keeps a second guard, loses rsauth's routes and role checks, and adds code that only forwards calls |

## References

- [rsauth README](https://github.com/atb00ker/rsauth/blob/main/README.md)
- [rsauth integration guide](https://github.com/atb00ker/rsauth/blob/main/docs/integration.md)
- [rsauth ADRs](https://github.com/atb00ker/rsauth/blob/main/docs/adr/README.md)
- [ADR-001: Domain-Driven Design and Clean Architecture](./001-domain-driven-design.md)
- [ADR-002: Database Migrations and Local Seed](./002-database-migrations-and-seed.md)
- [ADR-004: Contracts and Type Sharing](./004-contracts-and-type-sharing.md)
