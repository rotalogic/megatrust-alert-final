# Design Direction: MegaTrust Alert

> Critical Disaster & Tsunami Evacuation System for Coastal Residents in Indonesia.

## Design Read
Reading this as: Emergency Civil Defense & Tsunami Evacuation Dashboard for Indonesian coastal citizens and disaster response volunteers, in a high-clarity, authoritative civil utility visual language, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Dials
- **ENERGY: 2 (Balanced)** - Urgent emergency gravity without chaotic visual noise or generic neon AI styling. High contrast, decisive alert hierarchy.
- **RHYTHM: 2 (Structured & Contextual)** - Tailored sections: top alert banner, elevation terrain cross-section, map viewer, step-by-step pedestrian evacuation guidelines, and real seismic data tables.
- **MOTION: 1 (Functional Only)** - Subtle status transitions and active siren pulsating pulse; no decorative bouncing or floating AI slop.

## Visual Identity & Palette
- **Primary Civil Red / Alert**: `#dc2626` (WCAG AAA alert signal for tsunami threats and < 10 mdpl hazard zones).
- **Safe Zone Emerald**: `#059669` / `#10b981` (Standard international evacuation green for >= 40 mdpl safe zones).
- **Emergency Navy / Slate**: `#090d16` (Deep authoritative backdrop for critical alert cards and telemetry).
- **Themes**: the user picks dark (default) or light in the sidebar. Colours are tokens (`shell`, `ink`, `panel`, `panel-raised`, `line`, `fg` to `fg-4`, `tone-*`) that `html[data-theme='light']` overrides in `src/index.css`; do not hard-code `text-white` or `text-slate-300` on a themed surface. The language (Indonesia or English) is picked beside it.
- **Surface Neutrals**: the shell (sidebar, top bar) and every screen inside it are dark: `ink` `#090d16`, cards `panel` `#0e1626`, raised `#152036`, borders `#26334d`. Text on them is slate-300 or lighter. The sign-in and privacy pages stay light.
- **Typography**: Sans-serif system font with mathematical hierarchy. High legibility in low light and high-stress scenarios. No unneeded monospace headers, no tracked-out decorative labels.

## Antislop Compliance & Purpose Justifications
- **R-01 (Color)**: Strict palette of emergency red, safe emerald, slate navy, and clean neutral whites. No generic blue-purple gradients, no rainbow glow.
- **R-02 (Copywriting)**: 100% free of em-dash (`—`). Hyphens, colons, or parentheses only.
- **R-03 (Mobile)**: 44px+ touch targets, clean fluid reflow, no horizontal overflow.
- **R-06 (Typography)**: High contrast, 16px base body font, no faux terminal windows.
- **R-10 (Glassmorphism)**: Zero excessive blur. Clear opaque surfaces for high outdoor readability.
- **R-11 (Border Radius)**: Consistent 12px to 16px radius for cards and panels. Only functional tags use pill radii.
- **R-14 (Feature Layouts)**: Diverse content structures: telemetry cards, topographic contour diagrams, turn-by-turn routes, real seismic feed logs.
- **R-16 (Copywriting)**: Factual civil defense terminology based on BMKG & BNPB protocols (e.g., Rumus 20-20-20, Drop Cover Hold On, InaTEWS). Zero marketing buzzwords.
- **R-26 & R-32 (Interaction & Keyboard)**: All buttons functional, visible `:focus-visible` rings, dialogs closable via Escape, keyboard tab traversal.
