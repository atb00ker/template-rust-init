---
paths:
  - "**/*.rs"
  - "**/Cargo.toml"
---

# Model Routing for Rust Work

Apply the [feature conductor](../skills/feature-conductor/SKILL.md) for planning. Keep mechanical work with the current worker and design decisions with the lead.

1. Start with `cargo fmt --all` and a focused test. Use automatic fixes only on the intended work and review their diff.
2. Use `cargo clippy -p <crate> --all-targets --all-features --message-format short -- -D warnings` when that feature set applies. Preserve exit status when trimming logs. Send only the first actionable diagnostic and its context.
3. Reuse one debug profile, one feature set, cached dependencies and one Cargo invocation at a time per shared target. Reserve release builds for the final gate. Avoid `cargo clean`.
4. Escalate contract, lifetime, concurrency and security decisions. Never suppress warnings or add a clone, unwrap or test exclusion solely to pass a gate.
