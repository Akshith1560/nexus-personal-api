# Design System Specification: NEXUS Personal API (Samsung One UI Edition)

> **Project-Specific Invariant (2026-12-25)**: For NEXUS Personal API specifically, this **Samsung One UI-inspired original NEXUS design system** supersedes prior Apple Liquid Glass styling. No proprietary Samsung trademarks, logos, or copyrighted fonts are distributed.

## 1. Visual Theme & Atmosphere
- **Mood**: Calm, structured, high-clarity personal operating environment combining generous whitespace with crisp grouped One UI Focus Blocks.
- **Layout Separation**: Large expressive viewing headers paired with comfortable thumb-zone controls on mobile and an adaptive navigation rail on desktop/tablet.
- **Header Discipline**: Balanced top bar with NEXUS three-loop emblem, live connection status pill, Search button, Quick Control Centre button, and Settings link. **Zero visible `K` badge or keyboard-hint clutter in the header.**

## 2. Color Palette & Roles
| Semantic Token | Light Mode | Dark Mode | High Contrast | Functional Role |
| --- | --- | --- | --- | --- |
| `--bg` | `#F4F5F7` | `#000000` | `#000000` | Application canvas |
| `--surface` | `#FFFFFF` | `#141417` | `#000000` | One UI Focus Blocks & cards |
| `--surface-subtle` | `#F7F8FA` | `#1C1C21` | `#000000` | Grouped list rows & secondary controls |
| `--fg` | `#0B0D12` | `#F8FAFC` | `#FFFFFF` | Primary display headlines & body ink |
| `--muted` | `#525866` | `#A1A1AA` | `#F4F4F5` | Secondary metadata & descriptions |
| `--line` | `#E2E5EC` | `#27272E` | `#FFFFFF` | 1px hairlines & card borders |
| `--action-blue` | `#1D4ED8` | `#3B82F6` | `#FFFF00` | Cobalt accent, active tiles, focus rings |
| `--cta-bg` / `--cta-fg` | `#0B0D12` / `#FFFFFF` | `#FFFFFF` / `#000000` | `#FFFFFF` / `#000000` | Primary pill buttons |
| `--ok` / `--warn` / `--danger` | `#047857` / `#B45309` / `#B91C1C` | `#34D399` / `#FBBF24` / `#F87171` | `#00FF99` / `#FFFF00` / `#FF6B6B` | Honest live telemetry status pills |

## 3. Accent Palettes & Modes
- **Themes**: `system`, `light`, `dark`, `contrast` (High Contrast).
- **Accent Palettes**: `cobalt` (default), `violet`, `emerald`, `graphite`.
- **Density**: `comfortable` (`24px` card padding) and `compact` (`16px` card padding).

## 4. Typography
- **Display / Headings**: `Plus Jakarta Sans` (weights `600`, `700`, `800`, `-0.025em` tracking).
- **Body / Controls**: `Inter` + system sans fallback (`15px` base, `1.55` line height).

## 5. High-Definition 3D NEXUS Emblem
- **Geometry**: Three clearly distinguishable beveled interlocking geometric torus loops in 120° trefoil symmetry — Cobalt Blue (`#1D4ED8`), Electric Violet (`#7C3AED`), and Controlled Cyan-Blue (`#0EA5E9`).
- **Behavior**: Soft studio lighting, subtle desktop pointer parallax, `IntersectionObserver` offscreen pause (`frameloop="demand"` when offscreen or reduced-motion), explicit WebGL geometry/material disposal on unmount, and a matching crisp static SVG fallback (`NexusEmblemSvg`).

## 6. One UI Quick Control Centre
- Interactive modal/sheet panel triggered from the header or dashboard with real stateful controls for Theme, High Contrast, Reduced Motion, 3D Emblem toggle, Compact/Comfortable density, Accent palette, Live Presence update (`PUT /v1/profile/status`), and manual `/health` + `/ready` refresh.

## 7. Responsive Breakpoints
- **Desktop (`> 1080px`)**: Top navigation pills + adaptive left collapsible sidebar rail + 4-column KPI grids.
- **Tablet (`761px–1080px`)**: Compact left navigation rail + 2-column KPI grids.
- **Mobile (`<= 760px`, verified down to `320px`)**: Thumb-zone bottom navigation dock (`Overview`, `Hub`, `AI`, `Catalog`, `More`) + One UI bottom sheet for secondary routes, safe-area inset support, zero horizontal overflow.
