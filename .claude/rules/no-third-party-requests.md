---
paths:
  - "apps/**"
  - "packages/**"
  - "**/package.json"
  - "**/Cargo.toml"
---

# No Third-Party Requests

The owner's standing rule: every client (web app, desktop app, Android and iOS apps) and the API talk only to the servers a person or operator connects. The app serves everything itself.

## Never Add

- Web fonts or icon fonts from a CDN. Use system fonts or a font file bundled in the repository.
- Scripts, styles, or images from a CDN. Install the package and bundle it, or leave the feature out.
- Analytics, tracking, telemetry, A/B testing, or crash reporting, even when it is "anonymous" or off by default.
- Update checks, version pings, remote config, or feature flags fetched from a server the person did not add.
- Link previews, favicons, avatars, or embeds that fetch from other hosts.
- Android or desktop platform features that report to a vendor: keep the web view's Safe Browsing and metrics off, and app data out of cloud backups.

## Allowed

- The app's own origin and its bundled files.
- Servers the person adds in the app (their own API account, a sync server, an AI provider they set up).
- Services the API operator configures (Postgres, SMTP, the OpenID Connect provider).
- Plain links that open in the person's browser only when tapped (source code, docs).

## Before Adding a Host or Dependency

1. Ask: does a person or operator connect this server themselves? If not, do not add it.
2. If yes, document the host and the reason in the project's privacy or environment docs.
3. Keep the Content Security Policies tight (`apps/web` build config and each Tauri app's `tauri.conf.json`). Never add a third-party host to `script-src`, `style-src`, `font-src`, `img-src`, or `frame-src`.
