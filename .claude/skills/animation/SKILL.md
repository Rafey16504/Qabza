---
name: animation
description: Everything about motion and animation, web and React Native/Expo — build a new animation, add gestures/haptics/sheets/screen transitions in Expo, fix janky or dropped-frame animation, name a motion effect ("what's it called when…"), find places that should animate, audit a whole app's motion, or review existing animation code. Use whenever the task involves animating, transitions, springs, easing, gestures, or motion quality.
---

# Animation

One entry point for all motion work. Pick the mode that matches the request, then read
**only** that guide (each is a full skill on its own). Guides refer to each other by their
folder names below.

| The user wants to… | Read |
|---|---|
| Animate something in the **Expo / React Native** app (Reanimated, gestures, sheets, screen transitions, haptics, press feedback, stutter on device) | `guides/animate-expo/GUIDE.md` (+ `RECIPES.md`) |
| Animate something on the **web** (CSS, WAAPI, Framer Motion) | `guides/animate/GUIDE.md` (+ `RECIPES.md`) |
| Fix a **janky / choppy / dropped-frame** web animation, pick cheap properties, `will-change` | `guides/animation-performance/GUIDE.md` |
| Know **what an effect is called** ("the bouncy thing when…") | `guides/animation-vocabulary/GUIDE.md` |
| Find **where to add** animation ("what could be animated here?") — read-only proposals | `guides/find-animation-opportunities/GUIDE.md` |
| **Audit all motion** in the codebase and get a prioritized fix plan — read-only | `guides/improve-animations/GUIDE.md` (+ `AUDIT.md`, `PLAN-TEMPLATE.md`) |
| **Review** specific animation code / a diff against a high craft bar | `guides/review-animations/GUIDE.md` (+ `STANDARDS.md`) |

Qabza is an Expo app, so default to `animate-expo` when building, unless the target is
clearly web. Project rules in `.claude/CODING_PRACTICES.md` (reduced motion, accessibility)
override the guides.
