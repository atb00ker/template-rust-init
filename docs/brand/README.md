# RustInit Brand Kit

v1.0, December 2026. The brand for **RustInit** (`template-rust-init`), a full-stack starter: a Rust (axum) API and a React web app on a clean, layered structure.

The mark is **Layers**: three stacked layers for the template's clean, domain-driven structure (core, adapters, apps), with Ember on top.

## What's Inside

- `logo/svg` and `logo/png` (PNGs at 2x):
  - `rustinit-icon`: the mark on the Ink tile. The main logo.
  - `rustinit-icon-light`: the mark on a Paper tile with a Mist edge, for places where a dark tile is too heavy.
  - `rustinit-lockup`: icon plus wordmark. Use this wherever there is room. `-white` is for dark backgrounds; `-light-icon` pairs the light tile with the Ink wordmark.
  - `rustinit-wordmark`: "RustInit" text only, Outfit SemiBold, outlined. `-white` for dark backgrounds.
  - `rustinit-monochrome`: the mark in one colour on a transparent background, for stamps, embossing and single-colour print. `-white` for dark backgrounds.
  - `rustinit-favicon`: a simplified mark (bigger layers, wider gaps) for 16 to 48 px.
  - `rustinit-maskable`: full-bleed Ink square with the mark inside the safe zone.
- `icons`: `favicon.ico` (16, 32, 48), `favicon.svg`, `icon-16` to `icon-1024` PNGs, `apple-touch-icon-180.png`, `android-chrome-192.png`, `android-chrome-512.png`, `maskable-512.png`.
- `social`: `github-avatar-500.png` and `banner-1280x640` (repo social preview, README header).
- `colors`: `rustinit-tokens.css` (CSS variables with light and dark values) and `tokens.json`.

## Quick Use

Website `<head>`:

```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon-180.png">
<link rel="manifest" href="/site.webmanifest">
```

Web manifest icons:

```json
"icons": [
  { "src": "/android-chrome-192.png", "sizes": "192x192", "type": "image/png" },
  { "src": "/android-chrome-512.png", "sizes": "512x512", "type": "image/png" },
  { "src": "/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
]
```

Repo social preview: Settings, General, Social preview, upload `social/banner-1280x640.png`.

## Icon Sizes

| Size | File | Notes |
| --- | --- | --- |
| 16, 32, 48 | `icon-16/32/48.png`, `favicon.ico` | Built from the simplified favicon mark |
| 64 to 1024 | `icon-64` … `icon-1024.png` | Full mark on the rounded Ink tile |
| 180 | `apple-touch-icon-180.png` | Square, iOS rounds the corners |
| 192, 512 | `android-chrome-*.png` | Rounded tile |
| 512 | `maskable-512.png` | Square; keep the mark inside the centre 80% circle |

Below 24 px always use the favicon mark; the full mark's gaps close up.

## Colors

| Name | Hex | Use |
| --- | --- | --- |
| Ink | #23303A | Logo tile, headings, body text |
| Paper | #F7F5F0 | Background |
| Ember | #E07A5F | Top layer; accent shapes; accent text on dark (4.6:1 on Ink) |
| Rust Text | #A84F33 | Accent text and buttons on light (5.0:1 on Paper) |
| Mist | #DCE3E8 | Middle layer on Ink; dividers |
| Slate | #8C9AA5 | Bottom layer on Ink; graphics only |
| Slate Light | #6E7D89 | Middle layer on Paper; graphics only |
| Sage | #6FA287 | Status: healthy, success |

Ember Text (#B4573A) is 4.42:1 on Paper, just under WCAG AA, so RustInit uses Rust Text (#A84F33) for words.

## Typography

- Headings and the wordmark: **Outfit** SemiBold (600), tight tracking.
- Body: **Inter** Regular (400) and Medium (500).
- Code: **JetBrains Mono**, falling back to the system monospace.

All free on Google Fonts. The logo SVGs have text converted to outlines.

## Usage Rules

- Keep clear space around the logo equal to one layer's height (about a quarter of the tile).
- Don't recolour the layers, reorder them, rotate the mark or add shadows and gradients.
- Ember stays on top: it's the "your code goes here" layer.
- On photos or busy backgrounds use the icon on its tile, not the bare mark.
- Don't use the Rust language logo or its gear alongside or inside the mark.
