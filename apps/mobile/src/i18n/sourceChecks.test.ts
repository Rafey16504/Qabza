import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

// Static checks over the app source that keep the i18n and RTL work from regressing: user-facing words live in
// the strings modules, and layout uses start/end so it mirrors in Urdu. The on-screen RTL walk is step 26b.

const srcDir = fileURLToPath(new URL('..', import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    const isSource = /\.(ts|tsx)$/.test(entry.name) && !/\.test\.ts$|\.d\.ts$/.test(entry.name);
    return isSource ? [path] : [];
  });
}

const files = sourceFiles(srcDir).map((path) => ({
  name: relative(srcDir, path).split(sep).join('/'),
  // Comments are skipped: they're for developers.
  lines: readFileSync(path, 'utf8')
    .split('\n')
    .map((text, i) => ({ text, line: i + 1 }))
    .filter(({ text }) => !/^\s*(\/\/|\*|\/\*)/.test(text)),
}));

const where = (name: string, line: number, text: string) =>
  `${name}:${String(line)}  ${text.trim()}`;

describe('user-facing text', () => {
  // Words a player sees: JSX text, text props, Alert titles, header titles, and two-word sentences in quotes.
  const jsxText = /(?<!=)>\s*[A-Za-z][A-Za-z ,.'’!?-]{2,}\s*</;
  const textProp =
    /\b(label|title|intro|hint|placeholder|accessibilityLabel|accessibilityHint|headerBackTitle|headerTitle|dialogTitle|notificationTitle|notificationBody)(=|:\s*)["'`][A-Za-z][^"'`]*/;
  const alert = /Alert\.alert\(\s*["'`]/;
  const sentence = /["'`][A-Z][a-z]+(?: [A-Za-z'’,.]+){2,}["'`]/;
  // Not player-facing: developer logs, error causes, map style names and font stacks, brand lockup.
  const exempt =
    /console\.|logCode\(|new Error\(|throw |reloadAppAsync\(|\.includes\(|'(?:DIN Pro|Arial Unicode)/;
  const exemptFiles = new Set([
    'i18n/strings/en.ts',
    'i18n/strings/ur.ts',
    'features/map/qabzaMapStyle.ts',
  ]);

  it('lives in the strings modules, not in components', () => {
    const found = files.flatMap(({ name, lines }) =>
      exemptFiles.has(name)
        ? []
        : lines
            .filter(({ text }) => !exempt.test(text))
            .filter(
              ({ text }) =>
                jsxText.test(text) ||
                textProp.test(text) ||
                alert.test(text) ||
                sentence.test(text),
            )
            .map(({ line, text }) => where(name, line, text)),
    );
    expect(found).toEqual([]);
  });
});

describe('RTL layout', () => {
  // Physical sides don't mirror. Use start/end (marginStart, paddingEnd, borderStartWidth, start: …).
  const physical =
    /\b(margin|padding|border)(Left|Right)|border(Top|Bottom)(Left|Right)Radius|\b(left|right):|textAlign: 'right'/;
  // The map view doesn't mirror, so its ornaments are placed physically (and the compass is mirrored by hand).
  const physicalAllowed = new Set(['features/map/QabzaMap.tsx']);

  it('uses start/end instead of left/right', () => {
    const found = files.flatMap(({ name, lines }) =>
      physicalAllowed.has(name)
        ? []
        : lines
            .filter(({ text }) => physical.test(text))
            .map(({ line, text }) => where(name, line, text)),
    );
    expect(found).toEqual([]);
  });

  it('sets text through AppText / TextField, which align to the start edge', () => {
    const rawText = /import \{[^}]*\b(Text|TextInput)\b[^}]*\} from 'react-native'/;
    const allowed = new Set(['components/ui/AppText.tsx', 'components/ui/TextField.tsx']);
    const found = files
      .filter(({ name }) => !allowed.has(name))
      .flatMap(({ name, lines }) =>
        lines
          .filter(({ text }) => rawText.test(text))
          .map(({ line, text }) => where(name, line, text)),
      );
    expect(found).toEqual([]);
  });

  it('uses no arrows or chevrons that would point the wrong way in Urdu', () => {
    const directional = /'(chevron|arrow)\.(left|right|forward|backward)|'arrow_(back|forward)/;
    // BackButton mirrors its arrow itself.
    const allowed = new Set(['components/ui/BackButton.tsx']);
    const found = files.flatMap(({ name, lines }) =>
      (allowed.has(name) ? [] : lines)
        .filter(({ text }) => directional.test(text))
        .map(({ line, text }) => where(name, line, text)),
    );
    expect(found).toEqual([]);
  });
});
