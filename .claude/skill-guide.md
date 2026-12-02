# Skill Guide

Every skill in `.claude/skills/` and when to use it. Read this before starting a design, UI, motion, library,
review, launch or iOS task, so the right skill (and the right guide inside it) gets used.

How the skills work:
- **Router skills** (`ui-design`, `ui-polish`, `animation`, `pick-library`) only hold a table. Open the skill, pick
  the one row that matches, and read **only** that guide (`guides/<name>/GUIDE.md`), not every guide.
- **Invoke-only skills** (`/prototype`, `/ios-sync`, `/ios-install`) never start on their own. Suggest them; the
  user types the command.
- `.claude/CODING_PRACTICES.md` overrides every skill and guide (accessibility, reduced motion, licensed fonts,
  honest UX, privacy).
- Many guides are web-first (CSS, Tailwind, GSAP, Framer Motion). For the Expo app, keep the design decisions and
  translate the code to React Native.

---

## Catalog

### ui-design: how it should look (new UI, restyle, design system)
Use when designing or restyling a screen or app, choosing colours/type/spacing, or writing tokens to `docs/DESIGN.md`.

| Situation | Guide |
|---|---|
| New UI that doesn't look templated (**default**) | `design-taste-frontend` |
| Redesign / upgrade an existing screen or app | `redesign-existing-projects` |
| Premium, expensive, agency look | `high-end-visual-design` |
| Clean minimalist / editorial look | `minimalist-ui` |
| Raw industrial / brutalist / terminal look | `industrial-brutalist-ui` |
| Scroll-driven GSAP marketing / landing page | `gpt-taste` |
| Write a DESIGN.md design system (tokens + rules) | `stitch-design-taste` |
| Borrow from real products (74 brands: Stripe, Linear, Apple, Airbnb…) | `design-md`, then only 1–3 `design-md/<brand>/DESIGN.md` |
| **Native iOS/Android app**: 20-designs method, welcome screen that shows the app, **native tab bar** | `native-app` |
| Legacy v1 taste behaviour (rare) | `design-taste-frontend-v1` |

Native app rule (from `native-app`): use the platform tab bar (Expo Router `NativeTabs` from
`expo-router/unstable-native-tabs`, or `TabView` in SwiftUI). Never build a custom tab bar.

### ui-polish: make existing UI feel great and hold up
Use when a screen exists and needs refining, critiquing or hardening, not designing from scratch.

| Situation | Guide |
|---|---|
| Polish / critique a component: the invisible details (Emil Kowalski) | `emil-design-eng` |
| Apple-style feel: fluid gestures, springs, sheets, depth, materials, typography | `apple-design` |
| Stress-test with worst-case data (long names, empty states, huge numbers, emoji, non-Latin text) | `break-ui` (+ `CATALOG.md`) |
| Nested rounded corners look off (iOS 26 concentric corners) | `concentric-corners` |

### animation: all motion, web and Expo
Use for anything animated: transitions, springs, easing, gestures, haptics, sheets, jank.

| Situation | Guide |
|---|---|
| Animate in the **Expo / React Native** app (Reanimated, Gesture Handler, sheets, screen transitions, haptics, press feedback, stutter on device). **Default for Expo apps** | `animate-expo` (+ `RECIPES.md`) |
| Animate on the web (CSS, WAAPI, Framer Motion) | `animate` (+ `RECIPES.md`) |
| Janky / dropped-frame web animation, cheap properties, `will-change` | `animation-performance` |
| Name an effect ("what's it called when…") | `animation-vocabulary` |
| Find where animation should be added (read-only proposals) | `find-animation-opportunities` |
| Audit all motion in the codebase, prioritised fix plan (read-only) | `improve-animations` (+ `AUDIT.md`, `PLAN-TEMPLATE.md`) |
| Review specific animation code / a diff | `review-animations` (+ `STANDARDS.md`) |

`animate-expo` also says which native piece to use: `NativeTabs` for tab bars, `expo-router` for navigation,
sheets and menus.

### pick-library: choosing libraries
| Situation | Guide |
|---|---|
| Which library for X (charts, lists/virtualisation, OTP inputs, numbers, command menus, drag and drop, toasts, state, styling) | `pick-ui-library` |
| Set up or debug Sonner toasts | `ask-sonner` (+ `API.md`) |

Most picks are web libraries: for the Expo app, confirm React Native support first. Note what data any SDK sends
before adding it.

### Single-purpose skills

| Skill | Use when | Notes |
|---|---|---|
| `/prototype` | Can't decide between layouts: build several different versions behind a live picker, then promote one | Invoke-only |
| `/self-review` | Before every push or PR: local gates, project checklist, docs sync, PR description. Then it adds what the review taught to its own checklist | Run before `/code-review` and `/security-review` |
| `/launch-check` | Before launch, before messaging a waitlist, before a public URL, or "is this safe to ship?": hosting bills and spend caps, runaway functions, Supabase RLS and exposed keys, accessibility, SMS/email consent, testing on unusual phone setups | Arg: `cost`, `security`, `a11y`, `messaging`, `devices` or `all` |
| `/ios-sync` | Bring iOS up to Android parity, check Apple App Review rules and iOS-only extras, then give install steps | Invoke-only. Windows + xtool + free Apple ID |
| `/ios-install` | Exact steps to put a build on the iPhone: first setup, latest or older build, re-sign after 7 days | Invoke-only. Lists only the steps still left |
| `full-output` | Output would be truncated, or code came back with `// ...rest of code` placeholders | Forces complete files |
| `/update-graphify` | The SessionStart hook says the graph is 10+ commits behind, or before a PR after big code changes | Suggest it; run only when the user says so. Never a full `/graphify` rebuild unasked |
| `mobile-web` | A **web** app on phones / PWA: 100vh bug, input zoom, tap highlight, sticky hover, notch, pull-to-refresh | Not for React Native (use `animation` → `animate-expo`) |
| `write-swift` | Writing or reviewing Swift: native iOS modules (e.g. a Live Activity), Swift 6 concurrency, data races, retain cycles | Rare in an Expo app |

### Built-in commands (not in `.claude/skills/`)
- `/code-review`, `/security-review`: after `/self-review`, before a PR.
- `/simplify`: after a feature works, to clean up the change.
- `/run`: launch the app to see a change working.

### Optional plugins (install per project; see the setup README)
Unslop (de-AI a UI in passes), Apple Design / SwiftUI Pro / mobile-ios-design (HIG and SwiftUI for iOS projects),
Ponytail (write the least code), Elephant-Goldfish (spec review for `docs/plan.md`). Use them only if installed.

---
## By project phase (Qabza)

1. **Scaffolding** (Expo, Supabase + PostGIS, background location): no skill. Follow CLAUDE.md, CODING_PRACTICES.md
   and `docs/game-design.md`.
2. **Visual direction** (once, before many screens exist): `ui-design` to pick a direction for a territory game
   (bold, competitive, map-first) and write tokens to `docs/DESIGN.md`, including player territory colours that work
   in light and dark over the map. `/prototype` when stuck between layouts (e.g. the live activity screen); for the
   whole app's look, `ui-design` → `native-app` (20 very different designs, pick one).
3. **Building each feature** (recording, map territory, contests, profile): build normally; `pick-library` for maps,
   charts, lists (confirm React Native support); `animation` → `animate-expo` for territory filling in when a loop
   closes, capture feedback, sheets.
4. **Before calling a screen done**: `ui-polish` → `break-ui` with long player names, 0 territory, huge areas, many
   overlapping owners, emoji, Urdu text; then `emil-design-eng` / `apple-design` to polish.
5. **Before every push or PR**: `/self-review`, then `/code-review` and `/security-review` (location data, RLS,
   capture validation).
6. **Before launch** (and before messaging a waitlist): `/launch-check`.
7. **iPhone**: `/ios-sync` for parity and Apple's rules (background location is reviewed strictly), `/ios-install`
   for install steps.

Occasionally: `animation` → `improve-animations` to audit all motion, `full-output`, `/simplify`, `/run`,
`/update-graphify`.

Rarely: `mobile-web` (only for a web version), `write-swift` (only for native iOS modules, e.g. a Live Activity).
