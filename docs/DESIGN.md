# QABZA design system

The visual identity of QABZA (قبضہ, "Claim your city"). Code is the source of truth for values:
`apps/mobile/src/theme/` (tokens), `apps/mobile/src/components/ui/` (primitives),
`apps/mobile/src/features/map/qabzaMapStyle.ts` (basemaps). This file says **why** and the rules for using them.

---

## 1. Direction: "Truck Art"

Pakistani truck art, on a map: deep indigo ground, saturated magenta, marigold and turquoise, condensed sign-painter
headings. Loud where it's yours, quiet everywhere else. Not a fitness tracker (no orange-and-white feed, no pace-chart
chrome) and not a neon game (no gradients, no glow).

- **Dark + light, following the system setting** (`userInterfaceStyle: 'automatic'`). Dark is the original palette;
  light is derived from it. Components read tokens through `useTheme()` / `makeStyles()`; nothing caches one scheme's
  colours at module scope (files loaded before the router import `brand` statically).
- **Magenta means "yours".** Primary actions, your territory, the icon's ring. Turquoise means other players.
  Marigold is the secondary accent (chips, club/older claims). 60-30-10: indigo/neutral ground 60 %, magenta +
  marigold 30 %, turquoise 10 %.
- **Density: balanced. Motion: restrained,** with one designed beat (the claim).

## 2. Colour (`theme/colors.ts`)

| Token | Dark | Light | Role |
|---|---|---|---|
| `background` | `#15102B` indigo | `#F4F3FA` | Screens |
| `surface` | `#201A3B` | `#FFFFFF` | Cards, panels, tab bar, inputs |
| `surfaceRaised` | `#221B42` | `#ECEAF5` | Pull-to-refresh, raised bits |
| `border` | `#3A3263` | `#DCD8EA` | Hairlines, unselected outlines |
| `borderStrong` | `#756C9E` | `#8A84A6` | Secondary button and input outlines (3:1) |
| `text` | `#FBF3FF` | `#120F1F` | Body and headings |
| `textMuted` | `#B8AED6` | `#57516E` | Labels, notes, units |
| `accent` = `mine` | `#FF2E88` magenta | `#94004A` | Primary actions and **the player's own territory** |
| `onAccent` | `#0B0B0B` | `#FFFFFF` | Text on accent |
| `others` | `#19E3C6` turquoise | `#0B8E7A` | Every other player's territory (outline/fill, not body text) |
| `secondary` / `onSecondary` | `#FF8A00` / `#0B0B0B` | same | Marigold fills: chips, club/older claims |
| `secondaryText` | `#FF8A00` | `#A35400` | Marigold as text |
| `danger` / `onDanger` | `#FF6B5B` / `#1F0806` | `#C62828` / `#FFFFFF` | Delete, errors, recording dot |
| `warning` / `onWarning` | `#FFD23F` / `#1A1300` | `#8A5A00` / `#FFFFFF` | GPS lost banner, anti-cheat notice edge |
| `success` | `#5BE37D` | `#17703A` | Reserved |
| `overlay` | indigo 92 % | white 94 % | Chips and cards floating over the map |

`brand` holds the original Truck Art values (icon, splash, Android notification). **The light column departs from
the redesign spec on purpose:** the spec's light magenta `#FF2E88` and turquoise `#119986` have the same luminance and
collapse into one colour for deuteranopia, and `#FF2E88` can't be text on white. Light magenta is deepened to
`#94004A` (4.5:1 as text, white text on it) and turquoise to `#0B8E7A`.

Checked in `theme/colors.test.ts` for **both schemes**: every text token clears **4.5:1** on all three surfaces,
every on-colour clears 4.5:1 on its fill, `borderStrong` 3:1, every territory/trail/zone outline **3:1 on every
basemap fill**, map labels 4.5:1 on their halo, and **mine vs others at least 0.12 apart in OKLab** for normal,
protan, deutan and tritan vision (Machado 2009 simulation in `contrast.ts`). Change a value and the test says what
broke.

### Territory palette (colour-blind safe)

- **Mine: magenta, solid 3 pt outline, 28 % fill. Others: turquoise, dashed 2 pt outline, 18 % fill.** The outline
  pattern differs too, so colour is never the only cue. If a colour pair fails the CVD test, adjust lightness; never
  drop the pattern rule.
- **Territory skins** (step 25, `scripts/skin_patterns.py` → `assets/skins/`): stripes, dots, chevrons, jaali, phool.
  A 24 pt tile in one neutral ink (the text colour: pale at 55 % on the night map, dark at 45 % by day), drawn over the
  owner's fill and **under** the outlines, so a skin never hides the mine / others colour or outline difference. New
  skins follow the same rule: ink only, no colour of their own.
- Privacy zones are neutral (`mapColors.zone`), dashed, so they never read as anyone's territory.
- The trail is the text colour on a casing of the background colour: readable over every fill and both territories.
- Planned routes (`mapColors.plan`: marigold at night, deep amber `#A35400` by day) are dashed on the trail casing,
  under the live trail; the selected or followed one is thicker. Waypoints being drawn are plan-coloured dots.
- A new owner group (clubs, games) needs a new **pattern** as well as a colour, and rows in `colors.test.ts`.

## 3. The map: "Qabza Night" and "Qabza Day" (`features/map/qabzaMapStyle.ts`)

One Mapbox style spec over Mapbox Streets v8 tiles, kept in the repo (no Studio account; reviewable in PRs), built
twice from `mapColors.dark` / `mapColors.light`. `QabzaMap` uses the current scheme's style unless a `basemap` is
passed. **Night**: indigo land, deep-blue water, dark teal parks, roads in two indigo greys. **Day**: pale lavender
land, white roads with cream majors, pale blue water and green parks; every day fill stays light enough for the
turquoise outline to clear 3:1. Both: **footpaths dashed and kept visible** (that's where players go), labels in
English (falls back to the local name) with a land-coloured halo (4.5:1 or more), territory drawn **under** the labels
(`belowLayerID` = `road-label`). Mapbox logo and attribution stay on.

## 4. Type (`theme/typography.ts`)

- **Big Shoulders** 800/900 (SIL OFL, `@expo-google-fonts/big-shoulders`, the current Google family of Big Shoulders
  Display) for `display`, `title`, `heading` and `metricLarge` (the one big number on a screen: live distance,
  claimed area). Condensed sign-painter letters, the truck-art voice.
- **Space Grotesk** (OFL) with tabular figures for **numbers in rows** (`metric`, `metricUnit`) and buttons. Chosen in
  R1 over JetBrains Mono: its tabular figures line up like a mono, it was already loaded, and a third family costs
  bundle size for little. Labels over numbers and sections are `overline`: Space Grotesk Medium 13, uppercase,
  +1.5 letter-spacing (R2).
- **Headings are capitals**: `display`, `title` and `heading` set `textTransform: 'uppercase'` (screen readers keep the
  sentence-case string). A heading-sized **unit** ("km", "m²", "ha") overrides it back to `none`: "M" is not metres.
- **System font** for English body copy and labels: best at small sizes, follows the user's font.
- **Urdu** (step 18): every word-setting variant switches to **Noto Nastaliq Urdu** 400/700 (OFL,
  `@expo-google-fonts/noto-nastaliq-urdu`) when the app is in Urdu (`typeFor(colors, 'urdu')`, picked by `useTheme()`
  from the language). Nastaliq has no capitals, bold carries headings, and line height is ≈ 2.2× size (the font's
  extents are 2.5 em; tighter lines clip its stacked letters on Android). Sizes: display 30, title 26, heading 21,
  body 16, label 14, caption 12, button 16, buttonLarge 19. Numbers stay **Western digits** in the numeric faces in
  both languages (owner's call); units are Urdu words (کلومیٹر, مربع میٹر, ہیکٹر). Text that keeps its own script in
  either language (language names in the picker, the wordmark) reads `typeByScript.latin/urdu`.
- **RTL**: in Urdu the layout mirrors (I18nManager). Use `start`/`end` (`marginStart`, `borderStartWidth`,
  `start:`), never left/right; `AppText` aligns text to the start edge. The map itself doesn't mirror: its compass is
  placed in the top end corner by hand. Checked by `i18n/sourceChecks.test.ts`.
- Families are registered as `Display-*`, `Numeric-*` and `Urdu-*` (`fontAssets`, loaded by `useFonts` in the root
  layout).
- Variants: `display 40`, `title 30`, `heading 23`, `body 17`, `bodyStrong`, `label 15`, `labelStrong`,
  `caption 13`, `overline 13`, `button 17`, `buttonLarge 22`, `metric 26`, `metricLarge 84`, `metricUnit 15`. Screens use
  `<AppText variant>`, never raw `fontSize`.
- Every variant has an explicit `lineHeight`. Numbers never use `adjustsFontSizeToFit` in cards (it clipped the top
  of the value on Android, step 13's pace bug); values wrap, with the unit split off in `metricUnit`. The one
  exceptions are the live distance and the summary's claimed area (huge, single line, capped at 1.4× text scale).
- **One big number per screen.** Recording: the live distance. Summary: the claimed area (`ClaimMoment`); the
  distance, time and pace drop into one row (`LiveStats compact`).

## 5. Space, shape, touch (`theme/tokens.ts`)

- 4-pt grid: `xxs 2 · xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32 · xxxl 48`. Screen edges `lg` (lists) or `xl`
  (forms).
- Radius `sm 8 · md 12 · lg 16 · xl 20 · full`, always with `borderCurve: 'continuous'` (except pills). Cards `lg`;
  **buttons are pills** (`full`), regular and large.
- Touch: 44 pt minimum, 52 regular buttons, **72 for anything used while moving** (Start / Pause / Finish, type picker).
- Elevation is ink shadow (`colors.shadow`, softer in light) on map overlays, the `TopBar` and the floating tab bar
  only; elsewhere on screens, surfaces separate by tone and hairline borders.

## 6. Components (`components/ui/`)

`AppText` · `Button` (pill; primary magenta / secondary outline / destructive red; regular / large) · `PressableScale`
(press-in sink to 0.97 in 120 ms; dims when disabled) · `Card` + `cardStyle` · `StatTile` (overline label, value, unit;
wraps, never shrinks) · `TextField` · `Checkbox` · `FormError` (announced) · `FormScreen` (optional `header`) ·
`BulletList` · `Wordmark` · `Icon` (SF / Material symbol at a fixed size; on Android the glyph is divided by the font
scale so large text can't clip it). Selected chips (activity type, zone radius) are marigold `secondary` with a
`secondaryText` edge (3:1 on white). Tile rows wrap with `useScaledBasis`, so at large text each tile gets its own row. Extract on the second use; screens never set colours on these, they pick a variant.

Added in R3: `TopBar` (rounded card along the top of a main screen: takes the status bar's space, one row of leading
control · middle · trailing buttons, optional `below` slot, soft shadow; the stack header is hidden) · `BarButton`
(round icon button in a TopBar) · `BackButton` (the one back control for screens that draw their own bar; the arrow
points to the start edge and is flipped on Android in RTL, the only directional arrow allowed) · `RoundButton` (round
icon button floating over the map; `selected` = on, accent icon) · `MapPanel` (the control panel under a full-screen
map: rounded top that overlaps the map by `mapPanelOverlap`, clears the home indicator) · `StatusChip` (glanceable
status hanging under a TopBar; marigold `secondary` for news, `surface` for quiet state; fades only; announced politely)
· `InlineToggle` (words + system switch, two fit side by side in a panel) · `Tag` (small state pill, icon + words:
marigold for good news like "Loop closed", muted for "Earned nothing") · `TextLink` (magenta + underlined, ≥ 44 pt
tall; `link` or `button` role) · `SectionHeader` (icon, heading, one-line intro, optional trailing control).

### Layout (R3)

- **Three tabs: Me · Capture · Social**, Capture (the map) in the middle and first. iOS uses `NativeTabs` (Liquid
  Glass on iOS 26); Android draws `FloatingTabBar`, a pill over the bottom edge, hidden while a tab has a screen pushed
  and while the keyboard is up. Tab content clears it with `useTabBarInset()` (iOS's native bar is already in the
  safe area). Both read `features/navigation/tabItems.ts`.
- **Main screens start with a `TopBar`**: Capture = your picture (opens Me) · bell; Me = the Progress / Activities /
  Inbox segments; Social = Feed / Boards / Friends. Recording and the save screen are full-screen above the tabs.
- **Screens over a map** (recorder, save, Routes, Draw, Build a loop) are a full-screen map with a `TopBar` row of
  stats over it and the controls in a `MapPanel`; status goes in a `StatusChip` under the bar, floating map controls
  are `RoundButton`s above the panel. The map pads its camera by the bar and the panel. Capture's bottom is
  `CaptureDock`: Routes at the start edge, the big magenta Start (or "back to recording") at the end.
- **Hero band**: Me → Progress opens with `LevelHero` (picture, name, the level as the one big number, land held and
  rivals beside it, XP bar) in magenta, because it is all theirs; sections below use `SectionHeader`.
- **Planning screens** (Draw, Build a loop) share `PlanningLayout`: `RouteStatsBar` (back, distance, projected capture,
  help) with `ProjectionLine` under it (new / taken / already yours, or why there's no number), `RouteTypePicker`.
- **Inbox cards** (`InboxCard`): type + when with a `Tag` and a ✕ in the corner, the reason, then distance and moving
  time along the bottom; the card opens the activity.
- **Welcome / Join / Sign in**: Join leads with Google / Apple (a divider) and shows the terms; Sign in leads with the
  email field; each ends with an `AuthSwitchLink` to the other.

## 7. Motion and haptics (`motion` tokens)

- Press feedback on press-in (`PressableScale`), not on release. UI motion ≤ 300 ms, ease-out, never ease-in.
- Selection haptic on the activity type and zone radius pickers; Warning haptic when GPS is lost (existing).
- **The claim** (`features/activity/ClaimMoment.tsx`): when the capture result arrives while the summary is open and
  the activity claimed ground, a territory tile in the mine colour and fill stamps in (spring, damping 0.6, ~500 ms),
  "CLAIMED +area is yours now" (the area in `metricLarge`, mine colour) rises in after it, and one **Success** haptic fires as it lands. A result that was already there shows
  without motion or haptic.
- **Reduced motion**: no scale, rise or overshoot; a 250 ms fade stays (it explains the change) and the haptic stays
  (it isn't motion). `PressableScale` keeps its dim and drops the sink.
- Never animate while recording beyond what the numbers do; nothing invites looking at the phone mid-run.

## 8. Brand marks (`scripts/brand_icons.py`)

The mark is **L15 "Compass Q"** on a 100×100 grid: a magenta ring `circle(50,50,r28)` stroke 7, marigold N/S/E/W
ticks (`M50 16V24 M50 76V84 M16 50H24 M76 50H84`, stroke 3), a turquoise needle `50,50 60,44 88,88 44,60` that
crosses the ring like the tail of a Q, and a magenta centre dot r6, on indigo. Inverted variant (for later use):
magenta ground, indigo ring and dot. One script renders the app icon, the Android adaptive layers (foreground scaled
to 0.56 so the needle tip stays inside the 66 dp safe circle, indigo background, white monochrome), the splash tile
(an indigo rounded square, so it reads the same on the light and the dark splash ground) and the iOS Icon Composer
layer (`assets/expo.icon`). Change the geometry there, never by editing PNGs; `--check` fails if assets are stale.
The wordmark is **QABZA** in Big Shoulders Black (`display`), tracked +2 in the accent colour, with قبضہ beside it in
Noto Nastaliq Urdu Bold, the same in both languages.

## 9. Don'ts

- No hex colours, font sizes or spacing literals outside `theme/` (a one-off optical nudge gets a comment).
- No magenta for anything that isn't the player's or the primary action. No turquoise for anything but other players.
- No gradients, glows, glassmorphism, emoji as icons, or celebratory motion the player didn't cause.
- No colour-only meaning: every state has words, an icon or a pattern too.

---

**Last Updated**: 2026-12-03
