---
version: alpha
name: Spacex-Inspired-design-analysis
description: An inspired interpretation of SpaceX's design language — a mission-oriented aerospace brand built on a pure black canvas, full-bleed photographic and video heroes, and uppercase D-DIN display type set in tight vertical leading. UI chrome is intentionally minimal: a single ghost outlined rectangular button per band, all-caps eyebrow microtext, and a fixed top nav over photography. The system is unapologetically austere — black, white, and the imagery itself.
source: https://raw.githubusercontent.com/VoltAgent/awesome-design-md/main/design-md/spacex/DESIGN.md
used_for: nexus-personal-api console visual redesign (branch design/spacex-full-website)
constraint: No proprietary SpaceX trademarks, logos, wordmarks, or assets are copied. NEXUS branding, copy, endpoints, and auth are preserved 100%.
---

colors:
  primary: "#000000"
  ink: "#000000"
  on-primary: "#ffffff"
  on-primary-mute: "#f0f0fa"
  canvas-night: "#000000"
  canvas-night-soft: "#0a0a0a"
  canvas-light: "#ffffff"
  canvas-cool: "#f0f0fa"
  hairline-on-dark: "#3a3a3f"
  hairline-on-light: "#e0e0e8"
  link-on-dark: "#ffffff"
  link-blue-fallback: "#0000ee"
  ink-mute: "#5a5a5f"

typography:
  display-xxl:
    fontFamily: "D-DIN-Bold, Arial Narrow, Arial, Verdana, sans-serif"
    fontSize: 80px
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: 1.6px
  display-xl:
    fontFamily: "D-DIN-Bold, Arial Narrow, Arial, Verdana, sans-serif"
    fontSize: 60px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 1.2px
  display-lg:
    fontFamily: "D-DIN-Bold, Arial Narrow, Arial, Verdana, sans-serif"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0.96px
  body-lg:
    fontFamily: "D-DIN, Arial, Verdana, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: 0.32px
  body-md:
    fontFamily: "D-DIN, Arial, Verdana, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.32px
  button-cap:
    fontFamily: "D-DIN, Arial, Verdana, sans-serif"
    fontSize: 13.008px
    fontWeight: 700
    lineHeight: 0.94
    letterSpacing: 1.17px
  micro-cap:
    fontFamily: "D-DIN, Arial, Verdana, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 2.0
    letterSpacing: 0.96px
  caption:
    fontFamily: "D-DIN, Arial, Verdana, sans-serif"
    fontSize: 13.008px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0

rounded:
  xs: 4px
  sm: 8px
  md: 16px
  pill: 32px
  full: 9999px
  rect: 0px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 18px
  xl: 24px
  xxl: 32px
  huge: 48px

components:
  button-ghost-on-dark:
    backgroundColor: "{colors.canvas-night}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-cap}"
    rounded: "{rounded.rect}"
    border: "1px solid {colors.on-primary}"
    padding: 18px 24px
  button-ghost-on-light:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink}"
    typography: "{typography.button-cap}"
    rounded: "{rounded.rect}"
    border: "1px solid {colors.ink}"
    padding: 18px 24px
  text-input:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.xs}"
    padding: 12px 16px
  card-photo-band:
    backgroundColor: "{colors.canvas-night}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-md}"
    rounded: "{rounded.xs}"
    padding: 0px
  nav-bar-overlay:
    backgroundColor: "{colors.canvas-night}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-cap}"
    rounded: "{rounded.xs}"
    padding: 24px 32px
  link-on-dark:
    backgroundColor: "{colors.canvas-night}"
    textColor: "{colors.link-on-dark}"
    typography: "{typography.body-md}"
    rounded: "{rounded.xs}"
    padding: 0px
  footer-dark:
    backgroundColor: "{colors.canvas-night}"
    textColor: "{colors.on-primary}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
    padding: 32px 24px

## Overview

SpaceX's design language is an exercise in negation: pure black canvas, white display type set in tight vertical leading and uppercase, full-bleed photography or autoplaying rocket-launch video as the only chrome. There is no brand color beyond black-and-white; there are no decorative shapes; there are no card grids or pricing tables on the marketing pages. Every band is a single full-viewport photograph or video paired with one all-caps headline at `{typography.display-xxl}` (80px D-DIN-Bold) and one ghost-outlined rectangular CTA. The composition is closer to a film title card than a SaaS landing page.

The brand's depth is photographic. Mars landscapes, rocket exhaust plumes, the booster on a launchpad — these are the design system. Type sits over them at high opacity with no scrim, no gradient overlay; the photographs are graded so the type lands cleanly. When type does need a background, it sits on `{colors.canvas-night-soft}` (a barely-lifted near-black) with a 1px hairline in `{colors.hairline-on-dark}`.

Typography splits between **D-DIN-Bold** for display tiers (uppercase, tight tracking, condensed feel) and **D-DIN** regular for body and button labels. There is no third family. The display sizes are unusually tight in vertical leading (0.95–1.25) and unusually loose in horizontal tracking (1.6px positive at 80px) — the brand feels engineered rather than designed.

**Key Characteristics:**
- Single canvas: pure `{colors.canvas-night}` (`#000000`) for marketing; `{colors.canvas-light}` only where needed.
- Display tier in uppercase D-DIN-Bold with positive 0.96–1.6px letter-spacing — the brand's typographic signature.
- Full-bleed photography or autoplaying video as the dominant decorative element on every band; type sits directly on imagery with no scrim.
- A single `{button-ghost-on-dark}` per band — sharp rectangular ghost outline, never filled, never accent-colored.
- All-caps eyebrow microtext (`{typography.micro-cap}` and `{typography.button-cap}`) with positive 0.96–1.17px tracking — every chrome element shouts in caps.
- Fixed top nav overlaid on photography — no opaque background, just white-on-image.

## Colors

### Brand & Accent
The brand has no accent colors. Black and white do all the chromatic work; imagery supplies every other hue.

### Surface
- **Canvas Night** (`{colors.canvas-night}` — `#000000`): Default canvas. Pure black, no tint.
- **Canvas Night Soft** (`{colors.canvas-night-soft}` — `#0a0a0a`): Barely-lifted near-black for content sections needing subtle separation from the pure-black hero.
- **Canvas Light** (`{colors.canvas-light}` — `#ffffff`): Light surface.
- **Canvas Cool** (`{colors.canvas-cool}` — `#f0f0fa`): Pale cool-blue-white secondary surface.
- **Hairline on Dark** (`{colors.hairline-on-dark}` — `#3a3a3f`): 1px borders on dark surface chrome.
- **Hairline on Light** (`{colors.hairline-on-light}` — `#e0e0e8`): Borders on light-surface cards.

### Text
- **On Primary** (`{colors.on-primary}` — `#ffffff`): Default text on dark canvas.
- **On Primary Mute** (`{colors.on-primary-mute}` — `#f0f0fa`): Slightly cooled-white secondary text on dark surfaces.
- **Ink** (`{colors.ink}` — `#000000`): Default text on light surfaces.
- **Ink Mute** (`{colors.ink-mute}` — `#5a5a5f`): Secondary text on light surfaces.

### Link
- **Link on Dark** (`{colors.link-on-dark}` — `#ffffff`): Underlined inline link on dark canvas.

## Typography

### Font Family
The display tier is **D-DIN-Bold** — a condensed industrial sans inspired by DIN 1451. Fall back to Arial Narrow, then Arial, then Verdana. When D-DIN is unavailable, **Inter** at heavy weights (700+) with positive letter-spacing approximates the rhythm. Avoid serif or humanist sans.

### Hierarchy
| Token | Size | Weight | Line Height | Letter Spacing | Use |
|---|---|---|---|---|---|
| `{typography.display-xxl}` | 80px | 700 | 0.95 | 1.6px | Hero headline (uppercase) |
| `{typography.display-xl}` | 60px | 700 | 1.2 | 1.2px | Section opener (uppercase) |
| `{typography.display-lg}` | 48px | 700 | 1.25 | 0.96px | Sub-section heading (uppercase) |
| `{typography.body-lg}` | 16px | 400 | 1.7 | 0.32px | Body lead |
| `{typography.body-md}` | 16px | 400 | 1.5 | 0.32px | Default UI body |
| `{typography.button-cap}` | 13.008px | 700 | 0.94 | 1.17px | All-caps button label |
| `{typography.micro-cap}` | 12px | 400 | 2.0 | 0.96px | All-caps eyebrow / nav item |
| `{typography.caption}` | 13.008px | 400 | 1.5 | 0 | Helper / footer text |

### Principles
- **Uppercase across display.** Every display tier renders in uppercase. Sentence-case or title-case display headlines are not used.
- **Tight vertical leading on display.** 0.95 at 80px and 1.2 at 60px.
- **Wide horizontal tracking.** Positive 0.96–1.6px tracking on display sizes; positive 0.96–1.17px on caps eyebrows.

## Layout

### Spacing System
- **Base unit**: 8px (with denser sub-units 4 / 12 / 16 / 18 / 24).
- **Tokens**: `{spacing.xxs}` 4px · `{spacing.xs}` 8px · `{spacing.sm}` 12px · `{spacing.md}` 16px · `{spacing.lg}` 18px · `{spacing.xl}` 24px · `{spacing.xxl}` 32px · `{spacing.huge}` 48px.

### Grid & Container
- Every band is full-viewport-width with imagery filling the frame. Type sits inside an inner ~1200px reading column centered horizontally.

## Elevation & Depth
- Level 0: Flat — default and the only level on dark canvas surfaces.
- Level 1: Photographic — full-bleed image or video is the primary depth medium.
- No drop shadows, blurs, glows, or gradient overlays. Depth is photographic.

## Shapes

### Border Radius Scale
| Token | Value | Use |
|---|---|---|
| `{rounded.xs}` | 4px | Form inputs |
| `{rounded.sm}` | 8px | Card chrome, video frames |
| `{rounded.md}` | 16px | Larger surface chrome |
| `{rounded.pill}` | 32px | — not used as a CTA shape in this redesign |
| `{rounded.full}` | 9999px | — not used |
| `{rounded.rect}` | 0px | Sharp rectangular ghost CTAs and panels |

## Components

### Buttons
**`button-ghost-on-dark`** — the universal CTA on dark surfaces.
- Background transparent against the photographed canvas, 1px solid `{colors.on-primary}` border, text `{colors.on-primary}`, type `{typography.button-cap}` (uppercase, 13px / 700 / 1.17px tracking), padding `{spacing.lg} {spacing.xl}` (18px 24px), rounded `{rounded.rect}` **sharp rectangle (0px)**.
- Hover: 1px border fills to `{colors.on-primary}` background with `{colors.canvas-night}` text (border hover fill).

**`button-ghost-on-light`** — same button on light pages.
- Background transparent against light canvas, 1px solid `{colors.ink}` border, text `{colors.ink}`, otherwise identical.

### Cards & Containers
**`card-photo-band`** — full-bleed photographic band.
- Background `{colors.canvas-night}`, padding 0, rounded `{rounded.xs}`. Type and CTA sit overlaid.

### Inputs & Forms
**`text-input`** — form input.
- Background `{colors.canvas-light}`, text `{colors.ink}`, type `{typography.body-md}`, padding `{spacing.sm} {spacing.md}` (12px 16px), rounded `{rounded.xs}` 4px, 1px `{colors.hairline-on-light}` border.

### Navigation
**`nav-bar-overlay`** — top nav across the site.
- Background `{colors.canvas-night}` (transparent over the hero photo), text `{colors.on-primary}`, type `{typography.button-cap}` (uppercase). Fixed/sticky on scroll.

### Signature Components
- **Full-Bleed Photo / Video Hero** — every band is full-viewport. Type and CTA overlaid at high opacity with no scrim.
- **Uppercase Display Headline** — 80px D-DIN-Bold uppercase with 1.6px positive tracking.
- **`link-on-dark`** — inline links on dark canvas, white with persistent underline.
- **`footer-dark`** — site-wide footer. Background `{colors.canvas-night}`, text `{colors.on-primary}`, type `{typography.caption}`, padding `{spacing.xxl} {spacing.xl}` (32px 24px). Nav columns in `{typography.micro-cap}` (uppercase), small legal/copyright row at bottom.

## Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|---|---|---|
| Wide | ≥ 1500px | Full hero photograph; max-content type column at 1200px |
| Desktop | 1280–1499px | Default desktop layout |
| Laptop | 961–1279px | Type column tightens; photo crops adjust |
| Tablet | 768–960px | Display drops 80 → 60px; nav compresses |
| Mobile | 600–767px | Display drops to 48px; ghost button retains rectangular shape |
| Small Mobile | < 600px | Display drops to 40px; nav becomes hamburger |

### Touch Targets
- Ghost rectangular buttons hit ≥ 50×50px due to 18px vertical padding × 13px line-height. WCAG AAA compliant.
- Form fields stay at the 44px minimum height.

## Do's and Don'ts

### Do
- Use full-bleed imagery as the dominant decorative element on every band.
- Render display tiers in uppercase D-DIN-Bold with positive 0.96–1.6px letter-spacing.
- Use a single `{button-ghost-on-dark}` per band — sharp rectangular ghost outline only.
- Keep nav overlay-style (transparent, white-on-image).
- Keep all motion reduced-motion-safe.

### Don't
- Don't introduce brand accent colors — black, white, and imagery are the entire palette.
- Don't use drop shadows or gradient overlays on dark canvas.
- Don't render display tiers in sentence-case or title-case — uppercase is the brand.
- Don't use filled buttons on dark surfaces — the ghost outlined rectangle is the only CTA.
- Don't copy SpaceX trademarks, logos, wordmarks, or assets.
