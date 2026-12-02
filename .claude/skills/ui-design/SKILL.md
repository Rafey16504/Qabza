---
name: ui-design
description: Make a screen, page, or whole app look good and not generic/AI-templated — pick a visual direction, design new UI, redesign an existing one, apply a specific style (minimalist, brutalist, premium/agency, GSAP landing page), make a mobile app look native (native tab bar, welcome screen that shows the app, 20-designs method), write a DESIGN.md design system, or borrow patterns from 74 real product design systems (Stripe, Linear, Notion, Airbnb, Apple…). Use when designing or restyling UI, choosing colors/typography/spacing, or building design tokens.
---

# UI Design

One entry point for visual design. Pick the mode, then read **only** the guide(s) it names.

| The user wants to… | Read |
|---|---|
| Design new UI that doesn't look templated (**default**) | `guides/design-taste-frontend/GUIDE.md` |
| **Redesign / upgrade** an existing screen or app | `guides/redesign-existing-projects/GUIDE.md` |
| A **premium, expensive, agency** look | `guides/high-end-visual-design/GUIDE.md` |
| A **clean minimalist / editorial** look | `guides/minimalist-ui/GUIDE.md` |
| A **raw industrial / brutalist / terminal** look | `guides/industrial-brutalist-ui/GUIDE.md` |
| A scroll-driven **GSAP marketing / landing page** | `guides/gpt-taste/GUIDE.md` |
| Write a **DESIGN.md design system** file (tokens + rules) | `guides/stitch-design-taste/GUIDE.md` (+ `DESIGN.md` example) |
| **Real-world references** to borrow from (74 brands) | `guides/design-md/GUIDE.md` — then read only 1–3 `guides/design-md/<brand>/DESIGN.md` |
| A **native iOS/Android app** that doesn't look vibe-coded: many designs to choose from, native tab bar, a welcome screen that shows the app | `guides/native-app/GUIDE.md` |
| Exact old v1 taste behavior (rare, legacy) | `guides/design-taste-frontend-v1/GUIDE.md` |

Several guides are web-first (CSS, Tailwind, GSAP). For the Expo app, keep the design
decisions (type, color, spacing, hierarchy) and translate the implementation to React
Native. Project rules in `.claude/CODING_PRACTICES.md` (accessibility, licensed fonts,
honest UX) override the guides. For finishing details and feel, use `ui-polish`; for
motion, use `animation`.
