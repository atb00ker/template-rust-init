# Requirements Coverage

Maps each item in [requirements.md](./requirements.md) to an issue, behavior that already exists, or an explicit scope decision. Update this table when an issue closes or a requirement changes.

| Requirement | Covered by | State |
| --- | --- | --- |
| Start a new project from the current starter with a usable baseline | `scripts/create-project.mjs`; #19 generated a sample project and ran every CI step on it | Done (#19) |
| Make clear which parts are organization-wide and which a new project fills in | `docs/template/README.md`, Shared vs Local | Done (#20) |
| Move an improvement found in one project upstream into the template | `docs/template/README.md`, Moving a Change Upstream | Done (#20) |
| Bring a template change to other relevant repos | `docs/template/README.md`, Taking a Change Downstream | Done (#20) |
| Domain-only changes, skills and rules stay local | `docs/template/README.md`, classification step | Done (#20) |
| Taking a template update does not lose project-specific work | Per-file merge, never a whole-file copy (`docs/template/README.md`) | Done (#20) |
| Tell what a shared change adds and which repos need it | `docs/template/changes.md`, one row per change with each repo's state | Done (#20) |
| Keep boilerplate and architectural guidance current | Dependabot (`.github/dependabot.yml`) for dependencies; #19 audit for guidance | Existing; audited in #19 |
| Validate: create a sample repo from the baseline | Sample project from `create-project.mjs`, all CI steps green (#19) | Done (#19) |
| Validate: one downstream change moved upstream and into a second repo | `parallel-db-reads` lock rule: rsauth to template to copilot, logged in `docs/template/changes.md` (#20) | Done (#20) |
| Prescribe or build a propagation automation | Out of scope: the requirements say not to prescribe a mechanism | Deferred |

## Notes

- `idea.md` and `requirements.md` hold the supplied text. Two deliberate changes: each file gained a top-level heading (markdownlint `MD041`), and headings use title case (the `markdown-title-case` rule).
- #17 (align the template with its own conventions) has no requirement of its own; it is the base the other issues build on.
