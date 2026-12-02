# Native Mobile App Design

Rules for making an iOS/Android app look like a real app and not "vibe-coded". Use with the Expo skills
(`expo-native-ui`, `expo-router`, `expo-ui`) when the project is Expo.

## 1. Get the design by choosing, not by hoping

Claude rarely gets an app's design right on the first try. Instead of iterating on one design, ask for many:

> Give me 20 different designs for <app / screen>. Use different layouts, fonts, colours and styles, make them as
> different as possible, show them all, and I'll tell you which one I like best.

Use `/prototype` to put the variants behind a picker. Then lock the winner into tokens (`docs/DESIGN.md`) before
building more screens.

## 2. Use the platform's own components

- **Tab bar: use the native one** (Expo Router `NativeTabs` / native bottom tabs; `TabView` in SwiftUI). Don't build
  a custom tab bar. Native tabs fit every screen size (phones, iPad, new form factors) by themselves, feel like a
  real app, and pick up new OS designs (e.g. Liquid Glass) for free, with no per-device fixing. Instagram moved
  back to a native-style tab bar for this reason.
- Same idea for navigation bars, sheets, menus, pickers, switches, search bars and context menus: native first,
  custom only when there's a real product reason.
- Follow Apple's HIG and WWDC design guidance (animation, gestures, transitions, how a button reacts to a press)
  rather than guessing. `ui-polish` → `apple-design` covers the feel (it is Emil Kowalski's apple-design skill);
  for Swift code use `write-swift`. If the user has installed them, these go further:
  - `/apple-design` ([dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)): reviews screens
    and code against 123 HIG pages, citing the guideline; covers Liquid Glass, iPhone Duo, React Native, SwiftUI.
  - `/swiftui-pro` ([twostraws/swiftui-agent-skill](https://github.com/twostraws/swiftui-agent-skill)): catches
    the SwiftUI mistakes LLMs make (deprecated API, VoiceOver gaps, performance). iOS 26+ / Swift 6.4+.
  - `mobile-ios-design` (from [wshobson/agents](https://github.com/wshobson/agents)): HIG + SwiftUI patterns for
    building iOS screens (NavigationStack, TabView, SF Symbols, Dynamic Type).
- Nested rounded corners: `ui-polish` → `concentric-corners`.

## 3. The first screen shows the app

A welcome screen that's only a logo and one sentence tells people nothing; they must sign up before they see what
they get. Show the product instead (Cal AI does this):

- Screen-record the app doing its main thing (home, the core flow, the result).
- Loop it inside a phone frame on the welcome screen, **muted** (so it doesn't stop the user's music), with
  `playsInline`/no fullscreen, a poster frame while it loads, and a reduced-motion fallback (a still image).
- Optional: let the user drag/tap to enlarge it. Keep the sign-up button visible.
- Keep the recording current when the UI changes; an out-of-date demo is dishonest UX.

## 4. Anti-slop pass

Before calling a screen done: tokens only (no stray colours or radii), one clear primary action, real content, no
generic gradient-plus-emoji hero, platform fonts or a licensed font, and the `break-ui` stress test. If
`/unslop` ([heydamir/unslop](https://github.com/heydamir/unslop)) is installed, it audits a screen and fixes it in
passes (spacing, colour, icons, copy, type, layout, motion); it asks before any paid image generation.
