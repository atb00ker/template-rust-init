# Requirements Coverage

Maps each item in [requirements.md](./requirements.md) to an issue, behavior that already exists, or an explicit scope decision. Update this table when an issue closes or a requirement changes.

| Requirement | Covered by | State |
| --- | --- | --- |
| Start a new project from the current starter with a usable baseline | Existing `scripts/create-project.mjs`; #19 checks that a generated project builds and passes its checks | #19 |
| Make clear which parts are organization-wide and which a new project fills in | #20 (shared vs local inventory in the template docs) | #20 |
| Move an improvement found in one project upstream into the template | #20 (upstream process) | #20 |
| Bring a template change to other relevant repos | #20 (downstream process and demo) | #20 |
| Domain-only changes, skills and rules stay local | #20 (classification rules) | #20 |
| Taking a template update does not lose project-specific work | #20 (per-file merge, never a wholesale copy) | #20 |
| Tell what a shared change adds and which repos need it | #20 (change record per propagated change) | #20 |
| Keep boilerplate and architectural guidance current | Dependabot (`.github/dependabot.yml`) for dependencies; #19 audit for guidance | Existing + #19 |
| Validate: create a sample repo from the baseline | #19 | #19 |
| Validate: one downstream change moved upstream and into a second repo | #20 | #20 |
| Prescribe or build a propagation automation | Out of scope: the requirements say not to prescribe a mechanism | Deferred |

## Notes

- `idea.md` and `requirements.md` hold the supplied text. Two deliberate changes: each file gained a top-level heading (markdownlint `MD041`), and headings use title case (the `markdown-title-case` rule).
- #17 (align the template with its own conventions) has no requirement of its own; it is the base the other issues build on.
