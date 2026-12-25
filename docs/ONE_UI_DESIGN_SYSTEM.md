# Samsung One UI Design System Architecture (NEXUS)

See root `DESIGN.md` for the full 9-section token and component specification.

## Implementation Map
- **Tokens & Themes**: `apps/console/src/app/globals.css` (`data-theme="light|dark|contrast"`, `data-accent="cobalt|violet|emerald|graphite"`, `data-density="comfortable|compact"`, `data-motion="reduced|normal"`).
- **Adaptive Shell**: `apps/console/src/components/AppShell.tsx` (Desktop sidebar rail, Tablet compact rail, Mobile thumb-zone bottom dock + bottom sheet, zero `K` header badge).
- **Quick Control Centre**: `apps/console/src/components/QuickControlPanel.tsx` (Theme, High Contrast, Reduced Motion, 3D Emblem, Density, Accent, Live Presence, Health Refresh).
- **3D Emblem**: `apps/console/src/app/sculpture.tsx` (Three.js beveled interlocking loops) and `apps/console/src/app/art.tsx` (IntersectionObserver pause + `NexusEmblemSvg` fallback).
