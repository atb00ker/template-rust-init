# Requirements

## The Product

The Rust Init Template is a working starting point for host39 repositories. Its value is not only the first commit: a maintainer should be able to improve a convention once and carry that improvement to projects that use it. A person or coding agent opening a new repo should start from familiar architecture and guidance rather than reverse-engineer another project.

## Maintainer Workflows

- Start a new applicable project from the current starter and get a usable baseline for the shared structure, rules and skills. Make it clear which parts are organization-wide and which parts new projects are expected to fill in themselves.
- When someone improves a shared pattern in one project, they can identify what belongs upstream, update the template, and bring that change to other relevant repositories. Changes that only make sense in one domain stay local. The [shared conventions guide](../template/README.md) identifies where each kind of guidance belongs.
- Existing repositories should not lose project-specific work as a side effect of taking a template update. Maintainers should be able to tell what a shared change adds and which repos actually need it.

### Additional Project Details

- Continue the largely built Rust starter template as the starting point for applicable repos. Keep its boilerplate and architectural guidance current.
- If a downstream repo makes an architecture change that should apply across the organization, update the template and propagate it to the relevant downstream repos. The [development guide](../../.claude/DEVELOPMENT.md) holds the shared agent policy. Keep RustInit implementation guidance here and product-specific guidance with the product.

## Scope and Examples

A new organization-wide convention for project layout belongs in the template. Guidance tied to writing a particular app's content does not. The template is already substantially built; the work is to keep it useful and current, not to replace it or prescribe a specific propagation mechanism.

### Additional Project Details

- Review existing repository state and issues first. The meeting does not prescribe how to automate propagation.

## What to Validate

Create a sample repo from the baseline. Then take one architecture change from a downstream repo, move it upstream, and bring it to a second applicable repo without importing the first project's local rules.
