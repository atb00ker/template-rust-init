---
name: code-quality
description: Raises code quality in a repo or a change, starting with linters and formatters and going past them to naming, idiomatic code, performance, and removing unnecessary variables and lines. Use when asked to improve, polish, or review code quality, when finishing a feature before its PR, or when working a code quality issue.
---

# Code Quality

The goal is a codebase a reader finds high quality: correct, idiomatic, fast enough, and with nothing in it that does not need to be there. Passing the linters is the start, not the end. For deleting dead and old code, use `/code-cleanup`; for security, use `/security-check`.

## 1. Tools First

Run every linter, formatter, and type checker the repo has, read the output, and fix what they report. Make sure each tool actually runs and checks the files you expect; a linter that silently skips files or a config that ignores a folder counts as broken.

| Language | Tools (use the repo's targets when they exist) |
| --- | --- |
| Rust | `cargo fmt --check`, `cargo clippy --all-targets --all-features -- -D warnings`, `cargo check`, `cargo test` |
| TypeScript | `biome ci .` (or `biome check`), `tsc --noEmit`, the test runner |
| Markdown | `markdownlint` |
| Go | `gofmt -l`, `go vet`, `golangci-lint run`, `go test` |
| Dart | `dart format --set-exit-if-changed`, `flutter analyze`, the tests |
| Shell | `shellcheck` |

In repos made from the template, `make check` runs the set; `make lint` and `make type-check` run parts. Never silence a warning with an allow attribute or ignore comment to get green; fix the cause, or explain in the PR why the warning is wrong.

## 2. Names

Names carry most of the meaning. Follow the repo's `naming` rule, and check each name you touch against these:

- **Correct.** The name says what the thing is or does today. A name that lies (stale after a change, too broad, too narrow) is a bug.
- **No alphabet soup.** At least 3 characters. No single letters or letter strings like `a`, `b`, `x`, `abcd`, `tmp`, `res2`; no invented abbreviations. Common whole-word abbreviations the language already uses (`id`, `url`, `db` inside a database module) are fine.
- **Short.** Function and method names are 1 to 3 words, 4 at most; more than four is always too long. Variable names follow the same limit. Let the module, type, and parameter types carry the context instead of repeating it.
- **Readable.** A precise verb for functions (`parse`, `sum`, `revoke`), a noun for values, a question for booleans (`is_active`, `has_access`). No `From` / `Of` connectors, no type suffixes (`users_vec`, `itemsArray`).
- **Language casing.** Rust `snake_case` functions and `UpperCamelCase` types; TypeScript `camelCase` functions and `PascalCase` components and types; constants as each language expects.

## 3. Idiomatic Code

Write each language the way its experienced users do:

- **Rust.** `?` over manual `match` on errors; iterators over index loops; `impl From` / `TryFrom` over free conversion functions; borrow instead of clone; `Option` and `Result` combinators where they read better; no `unwrap` or `expect` outside tests and proven invariants; enums over boolean flags and stringly typed values.
- **TypeScript.** Strict types, no `any`; `const` by default; narrow with type guards and discriminated unions; `async`/`await` over promise chains; small pure functions; React components that derive state instead of syncing it with effects.
- **Every language.** Early returns over deep nesting; one level of abstraction per function; no clever code where plain code works; follow the patterns the repo already uses for the same job.

## 4. No Unnecessary Code

- No variable that is used once right after it is set, unless its name explains something the expression does not.
- No line, branch, parameter, or return value that changes nothing.
- No wrapper that only forwards a call, no abstraction with one implementation and no second use coming, no option nobody sets.
- No comments that repeat the code; comment only the why the code cannot say.
- Prefer the standard library and existing helpers over new code.

## 5. Performance

- Pick the right data structure and algorithm first; watch for nested loops over growing data and repeated lookups that a map would answer.
- No needless allocations, clones, or copies in hot paths; reuse buffers where it is simple.
- No N+1 queries; batch database work and run independent reads in parallel as the repo's `parallel-db-reads` rule says.
- No blocking work on async executors; stream large data instead of loading it all.
- On the web, avoid needless re-renders and large bundles; load heavy modules on demand.
- Measure before a complex optimization, and keep simple code where the gain would be small.

## Process

1. Pick the scope: the change, an area, or the whole repo (one PR per area).
2. Run the tools and fix their findings.
3. Read the code in scope against sections 2 to 5 and improve it. Behavior stays the same; a bug found on the way gets its own commit with a test.
4. Run the tools again.

## Done When

- Every linter, formatter, type checker, and test suite runs, checks the intended files, and passes. Name any check that could not run and why.
- The code in scope meets sections 2 to 5, and the PR description lists what changed per section.
