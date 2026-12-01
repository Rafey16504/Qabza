# QABZA redesign: "Truck Art" (ready-to-paste chat prompts)

The owner picked palette **#04 Truck Art** and logo **L15 Compass Q** from the identity explorations (2026-12-01).
This replaces step 16's "Night claim" look (saffron/sky). Two chats, R1 then R2, each one branch + PR from the latest
`main`. Paste the **Session rules** block from `docs/build-plan.md` (with `<N>` = `R1` / `R2`) and then the prompt.
These prompts carry the decided values, so a chat doesn't need the screenshots or the exploration page.

**R1 done (2026-12-01):** owner chose dark + light (system). The shipped light values differ from the table below
(magenta `#94004A`, turquoise `#0B8E7A`, marigold text `#A35400`) because the table's light pair collapses for
deuteranopia; `docs/DESIGN.md` §2 is now the source of truth for colours.

**R2 done (2026-12-01):** every screen walked in both schemes and at 2× text; the treatments are recorded in
`docs/DESIGN.md` §4–§6. This file is now history.

## Decided values

| Role | Dark (original) | Light (derived, outlines nudged to ≥3:1) |
|---|---|---|
| background | `#15102B` deep indigo | `#F4F3FA` |
| surface | `#201A3B` | `#FFFFFF` |
| text | `#FBF3FF` | `#120F1F` |
| C1 magenta: primary button, **mine** territory, my trail | `#FF2E88` | `#FF2E88` (outline 3.2:1) |
| C2 marigold: chips, club/older claims, secondary accents | `#FF8A00` | fills `#FF8A00`, outlines/text `#CC6E00` |
| C3 turquoise: **others** territory, "taken" pill | `#19E3C6` | fills `#19E3C6`, outlines/text `#119986` |
| on-C1 text | `#0B0B0B` (5.6:1) | `#0B0B0B` |

- Rule: 60-30-10. Indigo ground 60 %, magenta + marigold 30 %, turquoise 10 %.
- Display face: **Big Shoulders Display** 800/900 (condensed, sign-painter feel) for the wordmark, headings and the big
  claimed-area number. Labels/numbers in rows: a mono (JetBrains Mono) or keep Space Grotesk with tabular figures (decide
  in R1 and record it). Body: system / Inter. All OFL.
- Logo L15 "Compass Q", on a 100×100 grid: ring `circle(50,50,r28)` stroke 7 in C1; N/S/E/W ticks
  (`M50 16V24 M50 76V84 M16 50H24 M76 50H84`) stroke 3 in C2; needle polygon `50,50 60,44 88,88 44,60` in C3; centre
  dot r6 in C1; ground = background. Inverted variant: C1 ground, background-coloured ring/dot.
- Mine vs others stays **solid vs dashed** outline, never colour alone. Magenta vs turquoise must be checked with a
  CVD simulation (protan/deutan/tritan); if any pair collapses, adjust lightness, not the pattern rule.

---

## R1: Tokens, brand and map style

```
Skills: ui-design, expo:expo-design-system.
Read: docs/redesign-prompts.md (whole file, it is short), docs/DESIGN.md, apps/mobile/src/theme/ (colors.ts,
typography.ts, tokens.ts, colors.test.ts), scripts/brand_icons.py, features/map/qabzaNightStyle.ts (ranges).
Ask me first, with a recommendation: dark only (as now) or dark + light following the system setting.
Then: replace the "Night claim" palette with the Truck Art values above (both modes if chosen: tokens become
`colors.dark` / `colors.light` behind one `useTheme()`; files loaded before the router keep a static import).
Every text pair ≥4.5:1, every territory/trail/zone outline ≥3:1 on every basemap fill, plus a CVD check for
mine vs others, all in colors.test.ts. Retint the basemap to indigo (rename the style if light mode lands:
`qabzaNightStyle` + `qabzaDayStyle`). Load Big Shoulders Display through useFonts; decide the numbers face.
Redraw the icon, adaptive layers, splash and iOS icon from the L15 geometry in brand_icons.py (--check passes).
Rewrite docs/DESIGN.md §1–3 and §8 for the new direction (keep the rules that still hold). No screen changes beyond
what the token swap does on its own; R2 does the screens.
```

## R2: Apply across the app

```
Skills: ui-polish, animation, expo:expo-native-ui.
Read: docs/redesign-prompts.md, docs/DESIGN.md (as R1 left it), the "Progress" R1 line, components/ui/,
apps/mobile/src/theme/useTheme.ts.
Walk every screen on the emulator (scripts/emu_ui.py screenshot) in each supported mode and fix what the token swap
broke: hard-coded opacity tints, map overlays (chips, cards over the map), ClaimMoment colours, status bar style,
Stack header and tab bar colours, splash → first screen flash. Treatment cues from the reference app, done our way:
condensed uppercase display headlines, uppercase mono labels with letter-spacing, pill buttons, the claimed area as
the biggest number on the summary. Stress-test with seed_history.py worst-case data and large text. Light mode (chosen
in R1): check every screen in both schemes (`adb shell cmd uimode night yes|no`); the map style switches with the
theme without remounting the camera (QabzaMap picks `qabzaDayStyle` by scheme; verify the camera and layers survive);
the light splash → first screen. New tokens available: `secondary`/`onSecondary`/`secondaryText` (marigold chips),
`brand` (static). Wordmark in Big Shoulders. The tab bar, headers and status bar already follow the scheme.
```
