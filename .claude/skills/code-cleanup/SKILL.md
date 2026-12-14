---
name: code-cleanup
description: Runs a code cleanup pass and removes backward compatibility (dead code, old and deprecated code, shims, fallbacks, data migrations, duplication, stale docs, leftover TODOs). Use when asked to clean up, tidy, or shrink a codebase, to remove old or deprecated code, when working a cleanup issue, or when you find or are about to write a shim or upgrade path.
---

# Code Cleanup

A cleanup makes the repo smaller and clearer without changing what it does today. It removes; it rarely adds. For how the remaining code should read (names, idioms, performance), use `/code-quality`.

## Greenfield Before 1.0.0

Check the version first (`Cargo.toml` workspace version, `package.json`, or the latest tag). Until the `1.0.0` release this is a strict rule with no exceptions:

- Treat the repo as greenfield: a fresh codebase that no one has ever used or set up. Nothing is deployed, nobody holds old data, and everything is ephemeral.
- There is no backward compatibility of any level and no migration phase.
- Everything can be deleted, migrations included. Edit, squash, or delete migration files and start the schema over whenever that is simpler.

From `1.0.0` on, the repo's compatibility and migration rules take over and this section no longer applies.

### Never Add

- Migration shims, data migrations, backfills, or upgrade steps for existing rows.
- Fallbacks that read an old format, field name, env var, or route.
- Deprecated aliases, re-exports under old names, `#[deprecated]` items, or `@deprecated` tags.
- Default trait methods or optional fields that exist only so old implementers or old payloads keep working.
- Version negotiation, feature flags, or config switches that keep an old behavior alive.
- Comments or docs about how things used to work or how to upgrade.
- Any code that is not needed for what the repo does today.

### Always Remove

1. Search for the usual markers: `deprecated`, `legacy`, `compat`, `fallback`, `old_`, `previous`, `v1`, `migrate`, `upgrade`, `TODO: remove`, `for now`, `temporary`, and serde `alias` or `default` on fields that only serve old data.
2. For each hit, decide whether it serves today's behavior or an imagined earlier user. If the latter, delete it with its tests, docs, env vars, and changelog notes.
3. Point call sites at the one current name or shape. Leave no forwarding alias behind.
4. Rename freely. Contract names (JSON fields, columns, env vars, routes) may change too, as long as every producer and consumer in the repo changes in the same PR.

### Migrations

- Squash all migrations into one baseline, or delete them and start over, whenever that is simpler. Never write a migration whose only job is to move existing data; there is none.
- If the repo still has a hook or rule that makes committed migrations read-only (for example `deny-migration-edits.py` and a `no-migration-edits` rule), it predates this decision. Pause the hook by unwiring it from `.claude/settings.json` (keep the file for `1.0.0`) and change the rule to say migrations are editable until `1.0.0` and append-only after. Do this in its own PR, or tell the owner when you cannot.
- The developer applies migrations locally and recreates their database after a reset.

## Scope

1. Read the repo's `CLAUDE.md`, its rules in `.claude/rules/`, and the issue. The rules are the standard the code is cleaned against.
2. Pick the scope: the whole repo for a cleanup issue, otherwise only the area named. Split a whole-repo pass into one PR per area (one crate, one package, one app) so each diff stays reviewable.
3. Behavior stays the same. A real bug found on the way gets its own issue or its own commit with a test, never a silent fix hidden in the cleanup.

## Checklist

- **Backward compatibility.** Everything the greenfield section forbids.
- **Dead code.** Unused functions, types, modules, exports, features, dependencies, env vars, scripts, Make targets, and CI steps. Let tools find them first: Clippy warnings, `cargo machete` or `cargo udeps`, `tsc --noUnusedLocals`, Biome, and a search for each export's callers.
- **Duplication.** Two copies of the same logic become one, in the layer that owns it (domain rules in the core, not in handlers or the web app).
- **Layering.** Code in the wrong layer moves to the right one; `make boundaries` (or the repo's boundary check) stays green.
- **Comments and docs.** Delete comments that repeat the code, describe history, or are out of date. Make docs, READMEs, and `CLAUDE.md` match the code; remove docs for things that no longer exist.
- **TODOs.** Each `TODO`, `FIXME`, and `XXX` is done now, filed as an issue and removed, or deleted when no longer true.
- **Tests.** Remove tests for deleted code and tests that duplicate others. Keep coverage of behavior; never skip or delete a failing test to get green.
- **Dependencies.** Remove unused crates and packages, drop features nobody enables, keep versions in the workspace or catalog.
- **Leftovers.** Stale files, committed generated output, empty folders, old sample env keys.

## Rules

- Prefer deleting to rewriting. Add no abstractions, helpers, or options during a cleanup.
- Keep commits small and named for what they remove.
- Leave unrelated formatting to the formatter.

## Done When

- No code path, test, doc, env var, or migration exists only for an older version.
- Every checklist item was checked for the scope, and the PR description says what was removed per item (or "nothing found").
- `make check` (or the repo's full check) passes. Name any check that could not run, such as one needing Postgres.
