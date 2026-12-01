import { describe, expect, it } from 'vitest';

import { colors, mapColors, mapFills } from './colors';
import { contrastRatio } from './contrast';

const surfaces = [colors.background, colors.surface, colors.surfaceRaised];

describe('palette contrast (WCAG 2.1 AA)', () => {
  it.each(['text', 'textMuted', 'accent', 'danger', 'success', 'warning', 'others'] as const)(
    '%s reads at 4.5:1 on every surface',
    (token) => {
      for (const surface of surfaces) {
        expect(contrastRatio(colors[token], surface)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it.each([
    ['onAccent', 'accent'],
    ['onDanger', 'danger'],
    ['onWarning', 'warning'],
  ] as const)('%s text on %s fills reads at 4.5:1', (fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('control borders clear 3:1 on the background', () => {
    expect(contrastRatio(colors.borderStrong, colors.background)).toBeGreaterThanOrEqual(3);
  });
});

describe('territory over the night map', () => {
  it.each([
    ['mine', colors.mine],
    ['others', colors.others],
    ['privacy zone', mapColors.zone],
    ['trail', mapColors.trail],
  ])('%s outline clears 3:1 on every basemap fill', (_name, line) => {
    for (const fill of mapFills) expect(contrastRatio(line, fill)).toBeGreaterThanOrEqual(3);
  });

  it('map labels read at 4.5:1 on their halo', () => {
    expect(contrastRatio(mapColors.label, mapColors.labelHalo)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});
