import { withMainActivity, type ConfigPlugin } from 'expo/config-plugins';

/**
 * A push (or link) tapped after Android killed the app in the background, while it is still in recents: Android
 * rebuilds MainActivity with the intent it was first opened with and hands the tapped one to `onNewIntent` at once.
 * Expo's ReactActivityDelegateWrapper drops that call while expo-updates is still loading the app, so the tap only
 * opened the map. MainActivity holds the intent until the app has loaded (the delegate's first `onResume`), then passes
 * it on. The intent of the first launch is cleared on a rebuild: it was dealt with then, and expo-notifications would
 * keep it instead of the new tap. Debug builds load at once (the dev launcher reads intents itself), so they hold
 * nothing.
 */
const marker = 'heldIntent';

const edits: readonly (readonly [find: string, replace: string])[] = [
  ['import android.os.Build\n', 'import android.content.Intent\nimport android.os.Build\n'],
  [
    'class MainActivity : ReactActivity() {\n',
    `class MainActivity : ReactActivity() {
  // apps/mobile/plugins/withHeldIntent.ts: an intent that came while the app was still loading.
  private var heldIntent: Intent? = null
  private var appLoaded = BuildConfig.DEBUG

  override fun onNewIntent(intent: Intent) {
    if (appLoaded) {
      super.onNewIntent(intent)
      return
    }
    setIntent(intent)
    heldIntent = intent
  }

  private fun onAppLoaded() {
    appLoaded = true
    val held = heldIntent ?: return
    heldIntent = null
    onNewIntent(held)
  }

`,
  ],
  [
    '    super.onCreate(null)\n',
    `    if (savedInstanceState != null && !BuildConfig.DEBUG) setIntent(Intent(Intent.ACTION_MAIN))
    super.onCreate(null)
`,
  ],
  [
    '          ){})\n',
    `          ) {
            override fun onResume() {
              super.onResume()
              onAppLoaded()
            }
          })
`,
  ],
];

/** Adds the held intent to Expo's generated MainActivity.kt; throws if the template no longer looks as expected. */
export function holdIntentWhileLoading(mainActivity: string): string {
  if (mainActivity.includes(marker)) return mainActivity;
  return edits.reduce(
    (source, [find, replace]) => {
      if (source.split(find).length !== 2) {
        throw new Error(`withHeldIntent: MainActivity.kt has no single "${find.trim()}"`);
      }
      return source.replace(find, () => replace);
    },
    mainActivity.replaceAll('\r\n', '\n'),
  );
}

export const withHeldIntent: ConfigPlugin = (config) =>
  withMainActivity(config, (mod) => {
    mod.modResults.contents = holdIntentWhileLoading(mod.modResults.contents);
    return mod;
  });
