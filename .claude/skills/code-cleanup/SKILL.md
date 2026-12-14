---
name: code-cleanup
description: Runs a code cleanup pass over a repo or an area of it (dead code, duplication, stale docs, leftover TODOs, naming and layering drift). Use when asked to clean up, tidy, simplify, or reduce a codebase, or when working a cleanup issue.
---

# Code Cleanup

A cleanup makes the repo smaller and clearer without changing what it does. It removes; it rarely adds.

## Scope

1. Read the repo's `CLAUDE.md`, its rules in `.claude/rules/`, and the issue. The rules are the standard the code is cleaned against.
2. Pick the scope: the whole repo for a cleanup issue, otherwise only the area named. Split a whole-repo pass into one PR per area (one crate, one package, one app) so each diff stays reviewable.
3. Behavior stays the same. A real bug found on the way gets its own issue or its own commit with a test, never a silent fix hidden in the cleanup.

## Checklist

Work through each item for the area in scope:

- **Dead code.** Unused functions, types, modules, exports, features, dependencies, env vars, scripts, Make targets, and CI steps. Use the compiler and tools first: `cargo clippy` warnings, `cargo machete` or `cargo udeps` when available, `tsc --noUnusedLocals`, Biome, and a search for each export's callers.
- **Backward compatibility.** Before `1.0.0`, follow `/no-backward-compat` and delete every shim, alias, fallback, and data migration it forbids.
- **Duplication.** Two copies of the same logic become one, in the layer that owns it (domain rules in the core, not in handlers or the web app).
- **Layering.** Code in the wrong layer moves to the right one; `make boundaries` (or the repo's boundary check) stays green.
- **Naming.** Names that break the `naming` rule (`From` / `Of` connectors, more than three words, type suffixes) in code you touch. Do not mass-rename untouched code.
- **Comments and docs.** Delete comments that repeat the code, describe history, or are out of date. Fix docs, READMEs, and `CLAUDE.md` so they match the code; remove docs for things that no longer exist.
- **TODOs.** Each `TODO`, `FIXME`, and `XXX` is either done now, filed as an issue and removed, or deleted when no longer true.
- **Tests.** Remove tests for deleted code and tests that duplicate others. Keep coverage of behavior; never skip or delete a failing test to get green.
- **Dependencies.** Remove unused crates and packages, drop features nobody enables, and keep versions in the workspace or catalog rather than per crate.
- **Config and leftovers.** Stale files, generated output that should not be committed, empty folders, old sample env keys.

## Rules

- Prefer deleting to rewriting. Do not add abstractions, helpers, or options during a cleanup.
- Keep commits small and named for what they remove, so a reviewer can follow each step.
- Do not touch committed migrations unless `/no-backward-compat` allows it for this repo's version.
- Leave unrelated formatting alone; let the formatter own it.

## Done When

- Every checklist item was checked for the scope, and the PR description says what was removed per item (or "nothing found").
- `make check` (or the repo's full check) passes. Name any check that could not run, such as one needing Postgres.
