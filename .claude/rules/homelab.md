---
paths:
  - "apps/api/**"
  - "packages/database/**"
  - "**/Dockerfile"
  - "**/*compose*.yml"
---

# Homelab Defaults

The hosted server targets PostgreSQL in Docker. Ship one static Rust executable in a non-root scratch image. Serve HTTP on the internal network behind the operator's TLS proxy. Continue verifying outbound TLS. Keep provider credentials, database secrets and private certificates out of images and Git.

Use the shared migration path before listening. Default `AUTO_MIGRATE` to true, apply pending migrations under lock and reject divergent histories. Disabled mode verifies history without writes. Keep the explicit `server migrate` command, readonly grants and any optional first-run setup separate from automatic startup. For account-enabled apps prepare RSAuth before the application schema.

Use a persistent local volume for uploaded files when needed. Keep extra storage providers, serverless entry points and alternate server databases out of the default scaffold. Verify first startup, repeated startup and manual mode on disposable infrastructure. See [container deployment](../../docs/deployment-container.md).
