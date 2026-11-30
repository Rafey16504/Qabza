---
name: design-md
description: Reference library of 74 DESIGN.md files analyzing real product design systems (colors, typography, spacing, elevation, components, responsive rules) — Stripe, Linear, Notion, Supabase, Vercel, Airbnb, Apple, Spotify, and more. Use when choosing a visual direction, building a design system or tokens, or designing a page/component and you want a high-quality real-world reference to borrow patterns from.
---

# DESIGN.md Reference Library

Each subfolder holds one `DESIGN.md`: YAML front matter with design tokens (`colors`,
`typography`, spacing, radii), then prose sections — Overview, Colors, Typography, Layout,
Elevation, Components, Responsive Behavior, Known Gaps. Files are ~500 lines, so **read only
the 1–3 references that fit the task**, never the whole folder. Ignore the `README.md` files
(they only link to getdesign.md).

## How to use

1. Pick references by fit, using the index below. For MacroFix (consumer health/nutrition
   app, mobile-first, data-light dashboards), good starting points are `notion`, `airbnb`,
   `linear.app`, `wise`, `revolut`, `cal`, `supabase`, `spotify`.
2. Read the chosen `<name>/DESIGN.md` and extract *patterns*: spacing scale, type hierarchy,
   radius/elevation rules, component anatomy, responsive strategy.
3. Turn them into our own tokens and components. Blend, don't clone.

## Rules

- **Inspiration, not imitation.** Never ship another brand's logo, name, exact brand color
  as our primary, or signature layout as-is. MacroFix must not look like it impersonates them.
- **Fonts:** many systems use proprietary fonts (Airbnb Cereal, SF Pro, Söhne, etc.). Use the
  file's "font substitute" notes and pick a commercially licensed font (e.g. Google Fonts).
- **Accessibility wins.** Re-check any borrowed color pair against WCAG AA contrast.
- Project rules in `.claude/CODING_PRACTICES.md` override anything in these files.

## Index

- **Dev tools / infra:** `vercel`, `supabase`, `linear.app`, `cursor`, `warp`, `raycast`,
  `sentry`, `posthog`, `hashicorp`, `mongodb`, `clickhouse`, `resend`, `mintlify`, `sanity`,
  `expo`, `composio`, `voltagent`, `opencode.ai`, `replicate`, `together.ai`, `ollama`
- **AI companies:** `claude`, `cohere`, `mistral.ai`, `x.ai`, `minimax`, `elevenlabs`,
  `runwayml`, `lovable`, `nvidia`
- **Productivity / SaaS:** `notion`, `figma`, `framer`, `webflow`, `miro`, `airtable`,
  `slack`, `intercom`, `zapier`, `cal`, `superhuman`, `clay`, `shopify`
- **Fintech / crypto:** `stripe`, `wise`, `revolut`, `mastercard`, `coinbase`, `kraken`,
  `binance`
- **Consumer / marketplace / media:** `airbnb`, `uber`, `spotify`, `pinterest`, `starbucks`,
  `nike`, `meta`, `theverge`, `wired`, `vodafone`
- **Hardware / automotive / luxury:** `apple`, `tesla`, `spacex`, `bmw`, `bmw-m`, `ferrari`,
  `lamborghini`, `bugatti`, `renault`, `playstation`, `ibm`, `hp`
- **Retro:** `dell-1996`, `nintendo-2001`
