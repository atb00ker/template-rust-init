# Rust Initialization Brand Kit

The brand for **Rust Initialization** (`template-rust-init`), a full-stack starter: a Rust API and a React web app.

The mark is **Last Block**. Three blocks are the base the template gives you, and the fourth, tilted one is what you add.

## What's Inside

- `logo/svg` and `logo/png` (PNGs at 2x):
  - `rustinit-icon`: the main logo, the blocks alone, for light backgrounds. `-on-dark` is for dark backgrounds.
  - `rustinit-icon-square`: the blocks on a white tile, for places that need a square. `-square-dark` is on a night tile.
  - `rustinit-lockup`: blocks and name, for light backgrounds. `-white` is for dark backgrounds.
  - `rustinit-wordmark`: the name only, Outfit SemiBold, outlined. `-white` is for dark backgrounds.
  - `rustinit-monochrome`: the mark in one color. `-white` is for dark backgrounds.
  - `rustinit-favicon` (SVG only): the blocks alone, follows light and dark.
  - `rustinit-maskable` (SVG only): a full square for masked icons.
- `icons`: the blocks alone from 16 to 1024 (`icon-*`), the square version at the same sizes (`icon-square-*`), `favicon.ico`, `favicon.svg`, and `site.webmanifest`. Apple touch, Android and maskable use the square version, because phones need a filled square.
- `social`: `github-avatar-500.png` (square) and `banner-1280x640`.
- `colors`: `rustinit-tokens.css` and `tokens.json`.

## Quick Use

```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon-180.png">
<link rel="manifest" href="/site.webmanifest">
```

## Colors

| Name | Hex | Use |
| --- | --- | --- |
| Blue | #2563EB | Base blocks; accent on light |
| Light Blue | #93C5FD | Tilted block; accent on dark |
| Bright Blue | #3B82F6 | Base blocks on dark |
| White | #FFFFFF | Main tile |
| Ink | #1E293B | Name and body text |
| Night | #0F172A | Dark tile and canvas |

## Usage Rules

- Keep clear space around the logo equal to a quarter of the logo.
- Don't move the tilted block, recolor the blocks or add shadows and gradients.
- Below 24 px use the favicon.

## Branding Permissions

See [BRANDING.md](../../BRANDING.md) for logo and icon reuse, including in forks.
