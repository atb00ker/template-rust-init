---
paths:
  - "packages/database/migrations/**"
  - "packages/database/src/repositories/**"
---

# Migrations

Migrations in `packages/database/migrations/` are plain SQL applied by sqlx.

## Before 1.0

No database exists that must be upgraded (see the `no-backward-compat` rule).

1. Migrations may be edited, squashed, or deleted until the `1.0.0` release. Prefer one baseline migration and change the schema by editing it (and its `.down.sql`). Never write data migrations, backfills, or upgrade paths for old rows.
2. Scaffold a first migration with `make migrations name=<snake_case_name>`; keep `.down.sql` an exact revert of `.up.sql`.
3. Follow the `postgres-column-alignment` rule.
4. Implement repository changes in `packages/database/src/repositories/` and register new tables in `packages/database/src/operations/describe/mod.rs` so readonly grants stay in sync.
5. Review the SQL and exercise the migration on a disposable PostgreSQL instance. Tell the developer when a changed checksum requires a fresh baseline. Preserve configured databases and leave any reset to the developer.

## From 1.0

Committed migrations are immutable: sqlx checksums every applied migration, so add a new migration for every change. The hook `.claude/hooks/deny-migration-edits.py` enforces this; it is paused until the `1.0.0` release (not wired in `.claude/settings.json`), and the `version-bump` skill turns it back on with the `1.0.0` bump.

## Not Allowed

- Running against a configured database without the developer’s authorization, including `make migrate`, `cargo run -p rustinit-database --bin migrate`, `sqlx migrate run` or `revert`. The deployed server uses the documented `AUTO_MIGRATE` setting. Tests may prepare isolated fixtures.
