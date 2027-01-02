# RustInit Architecture

## Starter structure

Use an Axum Rust API, SQLx/PostgreSQL and a React TypeScript web app. Put HTTP startup and routes in the app, contracts and generated types at the boundary, domain logic in core and persistence in a database adapter. Runtime configuration validates environment, origin and trust settings before listening. The web build is static and can install a cached shell without caching account data. Optional Tauri shells select the trusted API origin.

## Deployment and account boundaries

The database schema is applied once under a lock or by a separate privileged migration command; manual-mode startup verifies embedded migration history. Keep server, migration and reporting privileges distinct. The nonroot backend and static frontend deploy separately behind supported origin and TLS controls. Expose process health and database readiness independently. Reserve local API discovery and no-op authentication for development.

The optional accounts generator pins compatible RSAuth server and client contracts, mounts the authentication and administrator routes, and configures origins, recovery and permitted providers. Keep enrollment and data unlock separate from session recovery. Generated conformance tests exercise the paired provider contract against isolated PostgreSQL, mail and browser fixtures.

## Generation and updates

The upstream generator copies tracked reusable files, applies naming, chooses the native and account options and produces a project with an independent history where selected. Upstream product notes retained for generator maintenance are separate from downstream application intent. Starter IDEA, ARCHITECTURE and FEATURE files serve as upstream references where inherited and must be adapted to describe the actual product. Check local workspace changes, generated layouts and downstream-specific contracts before selectively propagating baseline changes.
