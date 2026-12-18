# Shared Changes

One row per change that moved upstream or flowed downstream, newest first. "n/a" carries a reason.

| Date | Change | From | Template | copilot | rsauth | taskies |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-18 | [DotMCP](https://github.com/atb00ker/dotmcp/blob/main/development/CLAUDE.md) owns shared rules and skills. Keep implementation guidance and executable guards local. | DotMCP #21 | [Current conventions](README.md) | Pending review | Preserve library-specific rules | Pending review |
| 2026-12-18 | [DotMCP](https://github.com/atb00ker/dotmcp) integration, branch guards, scoped CI and PostgreSQL Docker runtime with startup migrations | Shared delivery preferences | Homelab defaults | Pending review | Library conventions only | Pending review |
| 2026-12-16 | Always-on `no-backward-compat` and `code-quality` rules; `code-quality` skill folder (`naming.md`, `cleanup.md`, `examples/`); `naming` rule and `code-cleanup` skill retired; `no-migration-edits` becomes `migrations` and the hook is paused until `1.0.0` | Owner request (#30, #37 rule parts) | #39 | [copilot#39](https://github.com/host39/copilot/pull/39) | [rsauth#99](https://github.com/atb00ker/rsauth/pull/99) (keeps its `migrations` rule and paused hook) | [taskies#164](https://github.com/host39/taskies/pull/164) |
| 2026-12-14 | `code-quality` skill; `no-backward-compat` folded into `code-cleanup` with the greenfield rule | Owner feedback on #32 | #35 | Superseded by the 2026-12-16 row | Superseded by the 2026-12-16 row | Superseded by the 2026-12-16 row |
| 2026-12-14 | `code-cleanup`, `no-backward-compat`, `security-check` skills | Owner request (security check and cleanup issues) | #32 | `security-check` in [copilot#39](https://github.com/host39/copilot/pull/39); `code-cleanup` retired | `security-check` in [rsauth#99](https://github.com/atb00ker/rsauth/pull/99); `code-cleanup` retired | `security-check` in [taskies#164](https://github.com/host39/taskies/pull/164); `code-cleanup` retired |
| 2026-12-14 | `brand-kit` skill: kit layout and README header for every repo | Brand layout issues across host39 | #31 | n/a (copy on next sync) | n/a (copy on next sync) | n/a (copy on next sync) |
| 2026-12-13 | `parallel-db-reads`: read inside the transaction when a decision is made under a lock | rsauth (first registration, last-administrator guard) | #27 | [copilot#36](https://github.com/host39/copilot/pull/36) | Source; keeps its own examples | n/a (not tracked) |
