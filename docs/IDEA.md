# RustInit Idea

## Purpose

Give maintainers a living, working start for Rust-backed applications with a web client and optional device clients. Share runtime, accounts, conformance and repository practices across applicable projects while keeping domain choices owned by each product.

## Boundaries

Keep the plain starter small and add account integration and native shells when selected. Keep new generated projects independent. Propagate shared improvements deliberately through review and preserve adopters' local work. Apply reusable conventions to libraries and other layouts where they fit. This document describes the upstream intent as a reference to replace or adapt for a product.

## Success

A maintainer can generate a renamed workspace, run it locally, deploy it with least-privilege database access and run the matching checks. A project can add a domain without reimplementing common HTTP and account mechanics. An updater can distinguish an upstream baseline change from a local product decision.
