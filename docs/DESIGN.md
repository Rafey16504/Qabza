# QABZA design system

The visual identity of QABZA (قبضہ, "Claim your city"). Code is the source of truth for values:
`apps/mobile/src/theme/` (tokens), `apps/mobile/src/components/ui/` (primitives),
`apps/mobile/src/features/map/qabzaNightStyle.ts` (basemap). This file says **why** and the rules for using them.

---

## 1. Direction: "Night claim"

A city at night, seen from above, where the ground you've claimed glows. The map is quiet ink; your territory is the
brightest thing on screen; numbers read like a scoreboard. Not a fitness tracker (no orange-and-white feed, no
pace-chart chrome) and not a neon game (no gradients, no glow).

- **Dark only.** The app is played over a dark map; light screens next to it would flash. `userInterfaceStyle: 'dark'`.
- **One brand colour, saffron, and it means "yours".** Buttons, your territory, your claimed area, the app icon.
  Everything else stays neutral so saffron keeps its meaning.
- **Density: balanced. Motion: restrained,** with one designed beat (the claim).

## 2. Colour (`theme/colors.ts`)

| Token | Hex | Role |
|---|---|---|
| `background` | `#0F1217` ink 950 | Screens. Never pure black. |
| `surface` | `#181C23` | Cards, panels, tab bar, inputs |
| `surfaceRaised` | `#212731` | Pull-to-refresh, raised bits |
| `border` | `#2E3542` | Hairlines, unselected outlines |
| `borderStrong` | `#5C6576` | Secondary button and input outlines (3:1 on ink) |
| `text` | `#F3F0E8` chalk | Body and headings (warm, not blue-white) |
| `textMuted` | `#A7AEBA` | Labels, notes, units |
| `accent` = `mine` | `#FFB020` saffron | Primary actions and **the player's own territory** |
| `onAccent` | `#1F1503` | Text on saffron |
| `others` | `#5BB8F0` sky | Every other player's territory |
| `danger` / `onDanger` | `#FF7B6B` / `#2A0D08` | Delete, errors, recording dot |
| `warning` / `onWarning` | `#FFD866` / `#231B00` | GPS lost banner, anti-cheat notice edge |
| `success` | `#4CD3A5` | Reserved |
| `overlay` | ink 92% | Chips and cards floating over the map |

Every text pair clears **4.5:1** on all three surfaces, and every territory/trail/zone outline clears **3:1** on every
basemap fill. `theme/colors.test.ts` checks all of it: change a value and the test says what broke.

### Territory palette (colour-blind safe)

- **Mine: saffron, solid 3 pt outline, 28% fill. Others: sky, dashed 2 pt outline, 18% fill.** Orange vs sky blue
  is the Okabe–Ito pair that stays distinct for protanopia, deuteranopia and tritanopia, and the outline pattern
  differs too, so colour is never the only cue.
- Privacy zones are neutral grey (`mapColors.zone`), dashed, so they never read as anyone's territory.
- The trail is chalk on an ink casing: readable over land, water, parks and both territory colours.
- A new owner group (teams, step 20) needs a new **pattern** as well as a colour, and a row in `colors.test.ts`.

## 3. The map: "Qabza Night" (`features/map/qabzaNightStyle.ts`)

Our own Mapbox style spec over Mapbox Streets v8 tiles, kept in the repo (no Studio account needed; reviewable in
PRs). Ink land, deep-navy water, dark-green parks, roads in two greys, **footpaths dashed and kept visible** (that's
where players go). Labels in English (falls back to the local name), grey with an ink halo (≥4.5:1). Territory is
drawn **under** the labels (`belowLayerID` = `road-label`) so street names stay readable. Mapbox logo and
attribution stay on. Colours live in `mapColors`.

## 4. Type (`theme/typography.ts`)

- **Space Grotesk** (SIL OFL, `@expo-google-fonts/space-grotesk`, loaded by `useFonts` in the root layout) for
  display, titles, headings, buttons and **all numbers** (tabular figures). Geometric, a little technical, map-like.
- **System font** for body copy and labels: best at small sizes, follows the user's font, covers Urdu (the wordmark's
  قبضہ is system-drawn).
- Variants: `display 34`, `title 24`, `heading 20`, `body 17`, `bodyStrong`, `label 15`, `labelStrong`,
  `caption 13`, `button 17`, `buttonLarge 22`, `metric 26`, `metricLarge 72`, `metricUnit 15`. Screens use
  `<AppText variant>`, never raw `fontSize`.
- Every variant has an explicit `lineHeight`. Numbers never use `adjustsFontSizeToFit` in cards (it clipped the top
  of the value on Android, step 13's pace bug); values wrap, with the unit split off in `metricUnit`. The one
  exception is the live distance (huge, single line, capped at 1.4× text scale).

## 5. Space, shape, touch (`theme/tokens.ts`)

- 4-pt grid: `xxs 2 · xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32 · xxxl 48`. Screen edges `lg` (lists) or `xl`
  (forms).
- Radius `sm 8 · md 12 · lg 16 · xl 20`, always with `borderCurve: 'continuous'`. Cards `lg`, buttons `md`, big
  recording buttons `xl`.
- Touch: 44 pt minimum, 52 regular buttons, **72 for anything used while moving** (Start / Pause / Finish, type picker).
- Elevation is ink shadow on map overlays only; on screens, surfaces separate by tone and hairline borders.

## 6. Components (`components/ui/`)

`AppText` · `Button` (primary saffron / secondary outline / destructive coral; regular / large) · `PressableScale`
(press-in sink to 0.97 in 120 ms; dims when disabled) · `Card` + `cardStyle` · `StatTile` (label, value, unit;
wraps, never shrinks) · `TextField` · `Checkbox` · `FormError` (announced) · `FormScreen` (optional `header`) ·
`BulletList` · `Wordmark`. Extract on the second use; screens never set colours on these, they pick a variant.

## 7. Motion and haptics (`motion` tokens)

- Press feedback on press-in (`PressableScale`), not on release. UI motion ≤ 300 ms, ease-out, never ease-in.
- Selection haptic on the activity type and zone radius pickers; Warning haptic when GPS is lost (existing).
- **The claim** (`features/activity/ClaimMoment.tsx`): when the capture result arrives while the summary is open and
  the activity claimed ground, a saffron territory tile stamps in (spring, damping 0.6, ~500 ms), "+area is yours
  now" rises in after it, and one **Success** haptic fires as it lands. A result that was already there shows
  without motion or haptic.
- **Reduced motion**: no scale, rise or overshoot; a 250 ms fade stays (it explains the change) and the haptic stays
  (it isn't motion). `PressableScale` keeps its dim and drops the sink.
- Never animate while recording beyond what the numbers do; nothing invites looking at the phone mid-run.

## 8. Brand marks (`scripts/brand_icons.py`)

The mark is a **rounded-square loop, filled, with a trail crossing its corner**: a claimed block, a closed loop,
and a Q. Saffron on ink. One script renders the app icon, Android adaptive layers (foreground in the 66% safe zone,
ink background, monochrome), the splash mark and the iOS Icon Composer layer (`assets/expo.icon`). Change the
geometry there, never by editing PNGs. The wordmark is **QABZA** in Space Grotesk Bold, tracked +2, saffron, with
قبضہ beside it.

## 9. Don'ts

- No hex colours, font sizes or spacing literals outside `theme/` (a one-off optical nudge gets a comment).
- No saffron for anything that isn't the player's or the primary action. No sky for anything but other players.
- No gradients, glows, glassmorphism, emoji as icons, or celebratory motion the player didn't cause.
- No colour-only meaning: every state has words, an icon or a pattern too.

---

**Last Updated**: 2026-12-01
