import { describe, expect, it } from 'vitest';

import { holdIntentWhileLoading } from './withHeldIntent';

// The parts of Expo's template MainActivity.kt the plugin edits.
const template = `package com.qabza.app

import android.os.Build
import android.os.Bundle

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }

  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }
}
`;

describe('holdIntentWhileLoading', () => {
  const result = holdIntentWhileLoading(template);

  it('holds an early intent and passes it on once the app has loaded', () => {
    expect(result).toContain('import android.content.Intent\n');
    expect(result).toContain('override fun onNewIntent(intent: Intent) {');
    expect(result).toMatch(/super\.onResume\(\)\s+onAppLoaded\(\)/);
  });

  it('clears the first launch intent before a rebuilt activity starts', () => {
    expect(result).toMatch(/savedInstanceState != null .*\n\s+super\.onCreate\(null\)/);
  });

  it('changes nothing when the project was generated with it already', () => {
    expect(holdIntentWhileLoading(result)).toBe(result);
  });

  it('reads a file with Windows line ends', () => {
    expect(holdIntentWhileLoading(template.replaceAll('\n', '\r\n'))).toBe(result);
  });

  it('fails the build when the template changed', () => {
    expect(() => holdIntentWhileLoading(template.replace('){})', ') {})'))).toThrow(
      'withHeldIntent',
    );
  });
});
