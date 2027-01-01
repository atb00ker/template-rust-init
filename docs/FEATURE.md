# Features

## Scope and Shared Rules

RustInit is a working starter for maintainers building Rust-backed applications with a web frontend, optionally native shells and accounts. The starter supplies usable runtime and quality baselines, a project generator and a selective upstream/downstream workflow. A target project defines its own domain, product requirements, integrations, brand and platform decisions. Services, libraries and upstream-vendored apps can adopt relevant conventions without taking unrelated workspace folders. The upstream template retains template-specific product notes and artwork.

This file is a reusable upstream capability reference. The generator copies
it into new workspaces, where it describes inherited starter behavior, not
the generated application's business features. Run generation, recovery
conformance and shared propagation commands from the template checkout
where those scripts are available. For a generated or adopting project,
apply the rows that match its chosen setup and replace or supplement this
reference with its own feature specification as its product grows.

| Setup | Applicable outcomes |
| --- | --- |
| Plain API and web project | F-003–F-011, F-017 and F-019 where the corresponding parts are retained |
| Native project | Plain baseline plus the native selection and trust contract in F-002 |
| Account-enabled project | Chosen baseline plus F-012–F-016. F-015 conformance runs from the template checkout or through its generated fixtures |
| RustInit maintainer | The generator in F-001–F-002, reusable conformance in F-015, and shared evolution in F-017–F-019 |

## Feature Index

| ID | Outcome | Status |
| --- | --- | --- |
| [F-001](#f-001-generate-an-independent-renamed-project) | Generate an independent renamed project | Supported |
| [F-002](#f-002-select-native-shells-and-trusted-api-origin) | Select native shells and trusted API origin | Supported |
| [F-003](#f-003-start-local-development-or-one-service-at-a-time) | Start local development or one service at a time | Supported |
| [F-004](#f-004-distribute-a-web-shell-that-can-start-offline) | Distribute a web shell that can start offline | Supported |
| [F-005](#f-005-expose-health-readiness-and-local-api-discovery) | Expose health, readiness and local API discovery | Supported |
| [F-006](#f-006-apply-exact-network-and-configuration-controls) | Apply exact network and configuration controls | Supported |
| [F-007](#f-007-bound-open-http-resources-and-shut-down-cleanly) | Bound open HTTP resources and shut down cleanly | Supported |
| [F-008](#f-008-apply-migrations-automatically-or-verify-a-separately-applied-schema) | Apply migrations automatically or verify a separately applied schema | Supported |
| [F-009](#f-009-provision-an-isolated-reporting-role) | Provision an isolated reporting role | Supported |
| [F-010](#f-010-build-and-deploy-the-nonroot-api-and-static-frontend) | Build and deploy the nonroot API and static frontend | Supported |
| [F-011](#f-011-restore-a-postgresql-18-project-into-a-postgresql-19-baseline) | Restore a PostgreSQL 18 project into a PostgreSQL 19 baseline | Supported |
| [F-012](#f-012-generate-shared-rsauth-account-integration) | Generate shared RSAuth account integration | Supported |
| [F-013](#f-013-sign-in-through-enabled-password-mail-or-external-providers) | Sign in through enabled password, mail or external providers | Supported |
| [F-014](#f-014-recover-a-local-password-with-a-trusted-email-proof) | Recover a local password with a trusted email proof | Supported |
| [F-015](#f-015-verify-generated-account-conformance) | Verify generated account conformance | Supported |
| [F-016](#f-016-adopt-current-opaque-configuration-names) | Adopt current OPAQUE configuration names | Required |
| [F-017](#f-017-check-local-generated-and-ci-quality) | Check local, generated and CI quality | Supported |
| [F-018](#f-018-propagate-a-reusable-change-without-overwriting-local-work) | Propagate a reusable change without overwriting local work | Supported |
| [F-019](#f-019-protect-default-branch-and-change-review-workflows) | Protect default-branch and change-review workflows | Supported |

## Generate and Start a Project

### F-001 Generate an independent renamed project

**Supported**. Run `node scripts/create-project.mjs <fresh-directory> --name <slug>` from the RustInit template Git checkout. The generator copies tracked working-tree files and excludes local secrets, ignored/untracked data, Git metadata, symbolic links, dependencies and build output. Rewrite npm scope, crate/package identifiers, database names and product title consistently. Accept a custom title and package scope and optional skip-Git-init. Template artwork, its branding policy, bootstrap generator and template-specific product/change notes do not travel. Keep the project license and this copied upstream feature reference. Reject invalid names/options and incompatible output paths. Generate a project with a custom title and inspect its README, app configuration and workspace manifests for consistent names and absent template branding.

### F-002 Select native shells and trusted API origin

**Supported**. Include desktop and Android Tauri shells by default; require an HTTPS API origin for their release CSP, with the local API allowed in development. Specify `--no-native` to omit both apps, their shared native package, native workflow and Make integration; refresh the lockfile with the starter install command as applicable. The application identifier uses only eligible letters/digits in its project suffix. The desktop and Android implementations share the baseline client with platform-specific wrappers and separate build prerequisites. Test both variants and error on a native production endpoint with a path or cleartext nonlocal origin.

### F-003 Start local development or one service at a time

**Supported**. `make setup` installs dependencies, creates missing environment files, starts PostgreSQL, migrates and seeds. `make dev` starts API and web together, while `make dev-api` and `make dev-web` allow separate use. By default local API is port 3000 and browser development is port 4000. Local runtime logs are readable and structured deployment logs identify failures. Verify the home page reflects the API health with both services running, and retry/failure state when the API is unavailable.

### F-004 Distribute a web shell that can start offline

**Supported**. The production web app is installable where HTTPS or localhost and browser support exist. Network-first HTML falls back to cached shell after three seconds, on 5xx or when offline. Hashed static assets are cache-first; files over 4 MB are cached after initial use. Check for updates when an open page becomes visible with at most one check per hour and offer explicit reload. Cached old assets retain open-release continuity until a later update. Never cache API data, account responses, alternate origins or writes. The service worker is absent from development and native shells. With a server stopped, the same installed shell starts but does not return private server data.

## Runtime, Contracts and Database

### F-005 Expose health, readiness and local API discovery

**Supported**. GET / returns a JSON status of ok. GET /health returns healthy process status even if the database later goes away. GET /health/ready returns database up and HTTP 200 when reachable, or database down, unhealthy and HTTP 503 when unavailable. Public local /doc and /ui expose OpenAPI and Swagger when configured for local development. Applications register their own typed routes and use shared contracts to generate TypeScript bindings. Unknown paths return structured 404, and request logs expose request IDs without leaking sensitive submitted values.

### F-006 Apply exact network and configuration controls

**Supported**. Validate environment and database fields before listening. The default interface is loopback, or wildcard within the container, port 3000. CORS accepts configured exact origins without paths, wildcard or trailing slash; local browser origins on localhost or 127.0.0.1 may use any port. No-op authentication is allowed only in local mode, and the plain starter's protected requests return 401 outside local unless the adopter implements a verifier or generates the accounts edition. Test a mistyped CORS origin before startup and a nonlocal no-op auth attempt; both are rejected.

### F-007 Bound open HTTP resources and shut down cleanly

**Supported**. By default reserve at most 1,024 simultaneous connections and 64 per directly connected peer, with the peer share bounded by half overall capacity and never lower than one. Close over-limit new connections for that peer. Limit request headers to ten seconds and handler work including body read to 30 seconds, returning 408 REQUEST_TIMEOUT when that deadline is reached. Close transports after 30 seconds without read/write progress; a continuously progressing response may continue longer. On shutdown stop accepting, allow up to eight seconds for in-flight work, then close remaining connections and the pool. A slow/busy peer cannot occupy every allowed connection, and the limit identifies the direct proxy peer independent of forwarded headers.

### F-008 Apply migrations automatically or verify a separately applied schema

**Supported**. Default startup migrates under a PostgreSQL lock before accepting HTTP. For a reduced-privilege API role, run the separate migration command and start with AUTO_MIGRATE=false. Verify that successful database migration IDs and checksums match embedded history before binding. Startup applies neither seeds nor reporting-role changes. The seed command refuses production, and can skip populated local development data using an opted-in boolean SQL query. Test normal readiness after migrations and refusal when history or database access is missing.

### F-009 Provision an isolated reporting role

**Supported**. Set the reporting secret on the one-off migration command to create/manage a database-specific default role `<DB_NAME>_readonly` or configured override, limited to 63 bytes. Reject roles with unsuitable memberships, elevated attributes, object ownership or rights outside the managed database. Grant read access to eligible registered tables or columns, preserve explicit allowable grants for other roles and revoke implicit PUBLIC connection to the managed database. Verify the reporting role can query allowed fields without writes and cannot read another application's data.

### F-010 Build and deploy the nonroot API and static frontend

**Supported**. Production build produces a standalone Rust server and static web assets. The small runtime container starts as UID/GID 10001, serves HTTP on the intended backend and expects a reverse proxy for TLS and a separate published frontend. Database TLS defaults on outside local with trusted bundled roots or an operator-supplied CA. Use protected environment/secret storage and check readiness before exposing traffic. Browser builds set the API origin through public build-time configuration. Deploying a frontend build with a separately hosted API needs exact CORS for that frontend. Check access through the proxy and verify the local development API docs are absent from production.

### F-011 Restore a PostgreSQL 18 project into a PostgreSQL 19 baseline

**Supported** as the verified upgrade workflow. Keep the old volume on its compatible PostgreSQL version, stop application writers and take separate role and database dumps. Restore into a fresh PostgreSQL 19 volume, preserving bootstrap administrator identity and existing grants, data and application and auth secrets. Health checks wait for TCP after final initialization, rather than transient startup-only socket readiness. Verify database version, records, role access and app readiness in manual-migration mode before accepting writes. Rollback before switching writers can use the retained original volume; later rollback first reconciles writes.

## Optional Accounts and Recovery

### F-012 Generate shared RSAuth account integration

**Supported** with `--auth`; the plain starter has no account provider dependency or screens. The account variant pins matching provider server, web contracts and vault code, mounts authentication and administrative routes, integrates migration and purge, and exposes shared sign-in and sign-out. Operator configures server secrets, provider origin, trusted browser link origin and supported methods. The first administrator uses the setup token. A password sign-in never sends the plaintext password to the server. Verify project generation with and without accounts and both layouts retain health functionality.

### F-013 Sign in through enabled password, mail or external providers

**Supported** when configured. Password and email flows use separate provider method availability. Email uses the configured trusted HTTPS /auth/email link and SMTP. OIDC login uses a registered public-client redirect /auth/callback and PKCE; forward authentication relies on provider-trusted gateway configuration. A configured passkey can serve as an allowed sign-in method. A separate MFA WebAuthn challenge follows provider eligibility for accounts that need a second step, with an unused recovery code offered only when the provider advertises that fallback. Configure matching relying party, public API and trusted account origins and secure mail links. First-administrator enrollment and account-schema migration remain separate setup flows before ordinary sign-in. External credential recovery stays with its identity provider. Test disabled email leaves password access and hides email recovery action.

### F-014 Recover a local password with a trusted email proof

**Supported**. Show Forgot password when the provider advertises recovery for password/email deployments. Enter an address and display the same Check Your Email result for unknown addresses; send only to the verified address. Use code or a clean-browser link to see the new-password form. Clear the received link fragment before redeeming, and return to ordinary sign-in following a successful update. Old password and revoked sessions fail. Show provider-specified results for passkeys and MFA. A device-only vault still needs an existing unlock method even after account recovery. An eligible administrator can issue authorized enrollment or MFA reset only when enabled; the receiver sets a password through the trusted /auth/enroll path.

### F-015 Verify generated account conformance

**Supported**. From the template checkout, the shared recovery suite generates isolated plain and account-enabled projects, runs with matching Rust and web provider dependencies, and uses disposable PostgreSQL/SMTP plus Chromium. Verify recovery enabled, unknown addresses, code/link, reset, expired/invalid and disabled-mail flows and authentication gates as covered. Export desktop/mobile capture artifacts. Existing adopters can reuse the suite and record exact provider pin, allowed methods, platform adaptations and unsupported cases.

### F-016 Adopt current OPAQUE configuration names

**Required**. Align the repo and generated account edition to the approved RSAuth configuration revision. Rename AUTH_OPAQUE_SETUP and its previous-key form to AUTH_OPAQUE_KEY and AUTH_OPAQUE_KEY_PREVIOUS. New projects must finish normal password setup using the renamed settings, and references to the old configuration must be removed under the approved compatibility policy.

## Maintain the Shared Baseline

### F-017 Check local, generated and CI quality

**Supported**. Shared commands format/lint, check type contracts and boundaries, run Rust/TypeScript tests and perform dependency/advisory checks. Generate migration pairs and web bindings from their reviewed source. CI scopes checks to relevant workspace paths and supports API/Bruno, Postgres, PWA and selected native work. PostgreSQL integration checks verify database-specific reporting grants and refusals when a database-backed job runs. Native build artifacts and browser captures cover their configured workflow surfaces, while installation and interaction with physical devices are separate acceptance cases. Local reproducible entry points include `make check`, `make test`, `make audit` and `make contracts`. A shared package depending on an app fails boundary verification. An account-enabled generated change must preserve provider/version conformance and ordinary health tests.

### F-018 Propagate a reusable change without overwriting local work

**Supported** as a reviewer-driven workflow maintained from the template checkout. Distinguish organization policy, template implementation and target-project rules. Generalize shared improvements upstream, update the template and run affected checks and fresh generation. For authorized downstream work, review per-file changes, keep local hooks, data, business rules and release decisions, and update any renamed references. Record origin, applicability, delivery evidence and reason for skipping a repo. Confirm a generic database transaction rule moves from a reference application to the template and into another adopter without inheriting the first application’s domain rules.

### F-019 Protect default-branch and change-review workflows

**Supported**. Copy applicable local development instructions, the push guard and merged-branch cleanup helper into generated projects. Preserve unrelated hook-chain behavior when adopting a later change. Check repository and branch before operations and require the existing verification safeguards. A default branch is not a branch-cleanup candidate and cannot be deleted by the protected helper. The project’s product directions remain local, and the upstream policy refresh records its source revision.

## Open Questions

- F-002 and F-015. Which downstream platforms and account recovery variants are expected to adopt the shared reference first? Run generated native conformance beyond currently checked scaffolding when a platform adopts it.
- F-016. Select the exact immutable RSAuth release for the renamed configuration. Coordinate matching Rust and web client pins before changing settings.
- F-018. A single propagation automation is outside the approved scope; consistency and ease of per-repository adoption should continue to be verified with the applicable existing workflow.
