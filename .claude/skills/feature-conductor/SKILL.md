---
name: feature-conductor
description: Plan a feature, fix interfaces, choose models by risk and integrate a verified change without repeated builds.
---

# Feature Conductor

Read [agent workflows](../agent-workflows/SKILL.md). The lead owns scope, design, interfaces, integration and the final decision. Use the owner's current model preference where available. Check the actual runtime before assigning models.

| Work | Starting point |
| --- | --- |
| Formatting, binding generation, mechanical checks | Existing commands |
| Mechanical edits with a reliable test | Small model such as Luna or Haiku, low effort |
| Bounded implementation, tests, docs or ordinary review | Sol or Sonnet, medium effort |
| Difficult planning, domain decisions, data safety, integration or security review | Astra or Opus, high effort |

1. State the user-visible outcome, relevant evidence on main and explicit exclusions. Choose the smallest complete change. Settle types, error paths, authorization and migration behavior first.
2. Keep trivial changes with the lead. Assign a worker an entire independent piece using the brief below. Read only the relevant files and the changed diff. Use the same worker for follow-ups and return design questions to the lead.
3. Follow [model routing](../../rules/model-routing.md) for Rust. Apply focused gates while iterating. After two failed attempts with the same symptom, reduce the reproduction or raise the reasoning tier with evidence. Stop expanding scope once acceptance is met.
4. Integrate once. Exercise the actual entry point, run the applicable local gates, review the final patch and batch necessary documentation. Record the outcome, evidence, limitations and next action.

## Worker Brief

```text
Outcome and acceptance
Owned paths and worktree
Relevant issue, examples and agreed interfaces
Allowed actions and shared build slot
Focused checks and failure stop condition
Report changed paths, evidence, risks and handoff
```
