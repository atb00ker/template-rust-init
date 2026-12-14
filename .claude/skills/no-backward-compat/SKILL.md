---
name: no-backward-compat
description: Removes backward compatibility before the 1.0.0 release. Use when you find or are about to write a shim, fallback, deprecated alias, old format reader, data migration, or upgrade path, when changing a schema, format, API, or config, and when asked to remove old or deprecated code.
---

# No Backward Compatibility

Until the `1.0.0` release there is strictly no backward compatibility of any level. Treat the repo as a fresh codebase that no one has ever used or set up: nothing is deployed, nobody holds old data, and everything is ephemeral. There is no migration phase. This rule wins over any habit of keeping old behavior working.

Check the version first (`Cargo.toml` workspace version, `package.json`, or the latest tag). From `1.0.0` on this skill no longer applies; the repo's compatibility and migration rules take over.

## Never Add

- Migration shims, data migrations, backfills, or upgrade steps for existing rows.
- Fallbacks that read an old format, an old field name, an old env var, or an old route.
- Deprecated aliases, re-exports under old names, `#[deprecated]` items, or `@deprecated` tags.
- Default trait methods or optional fields that exist only so old implementers or old payloads keep working.
- Version negotiation, feature flags, or config switches that keep an old behavior alive.
- Comments or docs that describe how things used to work or how to upgrade.
- Any code that is not needed for what the repo does today.

## Always Remove

When you touch an area, and when asked for a cleanup, delete what this rule forbids:

1. Search for the usual markers: `deprecated`, `legacy`, `compat`, `fallback`, `old_`, `previous`, `v1`, `migrate`, `upgrade`, `TODO: remove`, `for now`, `temporary`, and serde `alias`, `default` on fields that only serve old data.
2. For each hit, decide whether it serves today's behavior or an imagined earlier user. If the latter, delete it, together with its tests, docs, env vars, and changelog notes.
3. Change call sites to the one current name or shape. Do not leave a forwarding alias behind.
4. Rename freely. Contract names (JSON fields, columns, env vars, routes) may change too, as long as every producer and consumer in the repo changes in the same PR.

## Migrations Before 1.0.0

- Schema changes may edit the existing migration files or replace them. Squash all migrations into one baseline whenever that is simpler; deleting migration files and starting the schema over is allowed at any time.
- Never write a migration whose only job is to move existing data. There is no existing data.
- If the repo still has a hook or rule that makes committed migrations read-only (for example `deny-migration-edits.py` and a `no-migration-edits` rule), it predates this decision. Pause the hook by unwiring it from `.claude/settings.json` (keep the file for `1.0.0`) and update the rule to say migrations are editable until `1.0.0` and append-only after. Do this in its own PR, or tell the owner when you cannot.
- The developer still applies migrations locally; after a reset they recreate their database.

## Done When

- No code path, test, doc, or env var exists only for an older version.
- `make check` (or the repo's full check) passes.
- The PR description lists what was removed, so reviewers know the deletions are intended.
