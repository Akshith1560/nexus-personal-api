# Design System Specification: Nexus Personal API (Samsung.com + One UI Edition)

> **Provenance note**: `VoltAgent/awesome-design-md` does not currently include a merged `samsung` entry (community PR pending; `getdesign.md/design-md/samsung` is Pro-gated). Every token below is grounded in official **Samsung One UI Design Guidelines** (`developer.samsung.com/one-ui/color/system.html`) and measured **samsung.com** CSS conventions, adapted cleanly for Nexus Personal API without using Samsung trademarks or copyrighted assets.

---

## 1. Visual Theme & Atmosphere

- **Mood**: Bold, ultra-clean flagship hardware showcase meets calm, tactile One UI utility.
- **Philosophy**: Monochrome high-contrast canvases (`#FFFFFF` and `#F7F7F7` in Light flagship mode; `#000000` and `#17171A` in One UI Dark mode) let product visuals, interactive 3D renders, and live data carry all the visual energy.
- **Density**: Comfortable editorial showcase spacing on landing/overview sections (`48px–72px` section rhythm) paired with crisp `12px–16px` One UI focus-block spacing in interactive workflows (Hub, API Keys, AI Studio, Playground).
- **Surface Style**: Flat-first precision. Cards rely on tonal surface contrast (`#FFFFFF` vs `#F7F7F7`) and crisp `1px` inset hairlines (`#DDDDDD` light / `#2C2C32` dark) rather than heavy drop shadows.

---

## 2. Color Palette & Roles

| Semantic Token | Light (Samsung.com Flagship) | Dark (One UI Dark) | High Contrast | Functional Role |
| --- | --- | --- | --- | --- |
| `--bg` | `#FFFFFF` | `#000000` | `#000000` | Page canvas background |
| `--surface` | `#F7F7F7` | `#17171A` | `#000000` | One UI Focus Block & product showcase tiles |
| `--surface-elevated` | `#FFFFFF` | `#222227` | `#000000` | Inputs, dialogs, nested cards |
| `--fg` | `#000000` | `#FFFFFF` | `#FFFFFF` | Primary display headlines & body ink |
| `--muted` | `#555555` | `#B4B4BC` | `#FFFFFF` | Secondary copy, captions, metadata (WCAG AA/AAA) |
| `--line` | `#DDDDDD` | `#2C2C34` | `#FFFFFF` | Hairline dividers & inset card borders |
| `--brand-blue` | `#1428A0` | `#6EA8FF` | `#FFFFFF` | Brand heritage badge & high-contrast accent ink |
| `--action-blue` | `#2189FF` | `#3E91FF` | `#FFFFFF` | Active selection rings (`2px inset`), focus outlines, indicators |
| `--accent` | `#0057B8` | `#66B2FF` | `#FFFFFF` | Accessible text links, eyebrow labels, active tab text (≥7:1) |
| `--cta-bg` | `#000000` | `#FFFFFF` | `#FFFFFF` | Primary pill button fill (never blue on primary CTA) |
| `--cta-fg` | `#FFFFFF` | `#000000` | `#000000` | Primary pill button label |
| `--mint` | `#006B4F` | `#5EEAD4` | `#FFFFFF` | Live health dot, HTTP method pills, habit completion cells |

---

## 3. Typography Rules

- **Display / Headings**: `"Plus Jakarta Sans"` (geometric sans-serif inspired by Samsung Sharp Sans), weights `700`–`800`, tight display tracking (`-0.03em` to `-0.04em`).
- **Body / UI Controls**: `"Inter"`, `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `sans-serif` (clean neutral legibility inspired by SamsungOne), weights `400`, `500`, `600`, `700`.

| Role | Size | Weight | Line Height | Tracking |
| --- | --- | --- | --- | --- |
| Hero Display (`h1`) | `clamp(36px, 5.2vw, 64px)` | `700` | `1.06` | `-0.035em` |
| Section Headline (`.section`) | `28px` (mobile `22px`) | `700` | `1.2` | `-0.025em` |
| Tile / Metric Value (`strong`) | `30px` | `700` | `1.15` | `-0.03em` |
| Card Title (`h2`) | `17px` | `700` | `1.3` | `-0.015em` |
| Body Copy (`p`) | `15px` | `400` | `1.55` | `-0.01em` |
| Pill CTA / Nav Item | `14px` | `700` | `1.25` | `-0.01em` |
| Eyebrow / Badge (`small`, `b`) | `12px–13px` | `700` | `1.2` | `0.04em` uppercase |

---

## 4. Component Stylings

- **Primary Pill Button (`.primary`)**: Solid `#000000` fill with `#FFFFFF` text on Light (`#FFFFFF` fill with `#000000` text on Dark), `border-radius: 9999px`, `min-height: 44px`, `padding: 0 24px`, `font-weight: 700`. Hover shifts to `#313131` (Light) or `#E5E5EA` (Dark).
- **Secondary Outline Pill Button**: Transparent or surface fill with `1px solid var(--fg)` or `var(--line)`, `border-radius: 9999px`, `min-height: 44px`.
- **One UI Focus Block (`article`, `.editor`)**: `background: var(--surface)`, `border: 1px solid var(--line)`, `border-radius: 24px`, `padding: 24px`. Active/selected state uses `box-shadow: inset 0 0 0 2px var(--action-blue)` so card dimensions never shift.
- **Flagship Hero Stage (`.hero`)**: Full-width rounded `28px` obsidian showcase stage (`#0B0D12` → `#141C34` subtle radial studio lighting) with pure white display typography, white primary pill CTA, outline secondary pill CTA, and interactive 3D hardware-style centerpiece on the right.
- **Global Sticky Header (`header`)**: Crisp full-width top bar (`68px` height) with geometric uppercase `NEXUS` wordmark, centered horizontal navigation with Samsung's `2px` bottom active indicator bar, and circular `40px–44px` `#F7F7F7` utility icon buttons (`Command K`, `Settings`).
- **Inputs & Selects**: `min-height: 44px`, `border-radius: 12px` (or `9999px` for compact filter selects), `1px solid var(--line)`, `2px` `#2189FF` focus ring.

---

## 5. Layout Principles

- **Max Container Width**: `1320px` centered with `clamp(16px, 4vw, 40px)` horizontal gutters.
- **Showcase Rhythm**: Sticky Global Nav → Full-Width Dark Hero Launch Stage → 3-Column Live Telemetry Focus Blocks → Category Feature Showcase / Quick Requests → Structured Multi-Column Footer.
- **Spacing Scale**: `4px` (`xs`), `8px` (`sm`), `12px` (`md-sm`), `16px` (`md`), `24px` (`lg`), `40px` (`xl`), `64px` (`2xl`).

---

## 6. Depth & Elevation

- **Flat Surface Separation**: Prefer tonal steps (`#FFFFFF` → `#F7F7F7`) and `1px` borders over ambient shadows.
- **Glass Modifiers (`data-glass`)**:
  - `regular`: Crisp Samsung-style frosted utility bars (`backdrop-filter: blur(18px) saturate(150%)`) with opaque Focus Blocks.
  - `clear`: Translucent bar and dialog surfaces (`color-mix` 82%).
  - `tinted`: Subtle Samsung Blue `#1428A0` / `#2189FF` tint (10–16%) on navigation & dialogs while preserving full text contrast.
- **Reduced Transparency**: Automatically falls back to solid `var(--surface-elevated)` with `backdrop-filter: none`.

---

## 7. Do's and Don'ts

- **Do** use solid monochrome black/white pill buttons for primary actions and reserve `#2189FF` / `#0381FE` for selection rings, focus states, and accent indicators.
- **Do** keep Focus Blocks clean, spacious, and rounded (`20px–24px`) with generous touch targets (`>= 44px`).
- **Do** verify zero horizontal overflow down to `320px` viewport width and WCAG AA/AAA contrast across `light`, `dark`, and `contrast` themes.
- **Don't** fill primary CTA buttons with Samsung CI Blue `#1428A0` or `#2189FF`.
- **Don't** stack heavy drop shadows on flat showcase tiles or clutter the top navigation with nested dropdowns on mobile.

---

## 8. Responsive Behavior

- **Desktop (`> 930px`)**: Full horizontal Samsung.com top bar, side-by-side 2-column Hero Stage, 3-column Focus Block grid, 4-column footer.
- **Tablet (`761px–930px`)**: Compact top navigation (icons hidden in nav pills to prevent wrapping), balanced 3-column or 2-column grid.
- **Mobile (`<= 760px`, tested down to `320px`)**: One UI bottom navigation dock (`position: fixed; bottom: 12px`), stacked vertical Hero Stage with 3D render on top, single-column Focus Blocks, single-column footer, zero horizontal scroll (`scrollWidth === innerWidth`).

---

## 9. Agent Prompt Guide

- **Quick Color Reference**: Light canvas `#FFFFFF`, tile `#F7F7F7`, primary CTA `#000000`/`#FFFFFF`, border `#DDDDDD`, action ring `#2189FF`, accessible link `#0057B8`, heritage blue `#1428A0`. Dark canvas `#000000`, tile `#17171A`, primary CTA `#FFFFFF`/`#000000`, action ring `#3E91FF`.
- **Prompt Snippet**: *"Follow `DESIGN.md` at the repo root: Samsung.com flagship monochrome showcase + One UI Focus Blocks. Use solid black/white pill CTAs (`9999px`), flat `24px` rounded tiles with `1px` borders, `#2189FF` selection rings, and zero horizontal overflow at 320px."*
