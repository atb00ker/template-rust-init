# Shared Changes

One row per change that moved upstream or flowed downstream, newest first. "n/a" carries a reason.

| Date | Change | From | Template | copilot | rsauth |
| --- | --- | --- | --- | --- | --- |
| 2026-12-16 | Always-on `no-backward-compat` and `code-quality` rules; `code-quality` skill folder (`naming.md`, `cleanup.md`, `examples/`); `naming` rule and `code-cleanup` skill retired; `no-migration-edits` becomes `migrations` and the hook is paused until `1.0.0` | Owner request (#30, #37 rule parts) | PENDING | n/a (copy on next sync) | n/a (copy on next sync) |
| 2026-12-14 | `code-quality` skill; `no-backward-compat` folded into `code-cleanup` with the greenfield rule | Owner feedback on #32 | #35 | n/a (copy on next sync) | n/a (copy on next sync) |
| 2026-12-14 | `code-cleanup`, `no-backward-compat`, `security-check` skills | Owner request (security check and cleanup issues) | #32 | n/a (copy on next sync) | n/a (copy on next sync) |
| 2026-12-14 | `brand-kit` skill: kit layout and README header for every repo | Brand layout issues across host39 | #31 | n/a (copy on next sync) | n/a (copy on next sync) |
| 2026-12-13 | `parallel-db-reads`: read inside the transaction when a decision is made under a lock | rsauth (first registration, last-administrator guard) | #27 | [copilot#36](https://github.com/host39/copilot/pull/36) | Source; keeps its own examples |
