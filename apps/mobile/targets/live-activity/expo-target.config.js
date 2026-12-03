// Recording Live Activity (step 29b): a WidgetKit extension that @bacons/apple-targets adds at prebuild. No App Group
// or other entitlement: the app hands every value over through ActivityKit, so a free Apple ID can sign it.
// Colours are the app's dark palette (src/theme/colors.ts; app.config.ts has loaded the TS loader already).
const { brand, colors } = require('../../src/theme/colors');

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'widget',
  name: 'QabzaLiveActivity',
  displayName: 'Qabza',
  bundleIdentifier: '.LiveActivity',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit'],
  colors: {
    $accent: brand.magenta,
    laBackground: colors.dark.background,
    laText: colors.dark.text,
    laMuted: colors.dark.textMuted,
    laAccent: colors.dark.mine,
    laLive: colors.dark.danger,
  },
});
