import { describe, expect, it } from 'vitest';

import { colors, mapColors, mapFills, type ColorScheme } from './colors';
import { contrastRatio, cvdDistance } from './contrast';

const schemes: ColorScheme[] = ['dark', 'light'];

describe.each(schemes)('%s palette contrast (WCAG 2.1 AA)', (scheme) => {
  const c = colors[scheme];
  const surfaces = [c.background, c.surface, c.surfaceRaised];

  it.each([
    'text',
    'textMuted',
    'accent',
    'secondaryText',
    'danger',
    'success',
    'warning',
  ] as const)('%s reads at 4.5:1 on every surface', (token) => {
    for (const surface of surfaces) {
      expect(contrastRatio(c[token], surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each([
    ['onAccent', 'accent'],
    ['onSecondary', 'secondary'],
    ['onDanger', 'danger'],
    ['onWarning', 'warning'],
  ] as const)('%s text on %s fills reads at 4.5:1', (fg, bg) => {
    expect(contrastRatio(c[fg], c[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('control borders clear 3:1 on the background', () => {
    expect(contrastRatio(c.borderStrong, c.background)).toBeGreaterThanOrEqual(3);
  });
});

describe.each(schemes)('territory over the %s map', (scheme) => {
  const c = colors[scheme];
  const map = mapColors[scheme];

  it.each([
    ['mine', c.mine],
    ['others', c.others],
    ['privacy zone', map.zone],
    ['trail', map.trail],
    ['planned route', map.plan],
    ['position dot', map.position],
  ])('%s outline clears 3:1 on every basemap fill', (_name, line) => {
    for (const fill of mapFills(map)) expect(contrastRatio(line, fill)).toBeGreaterThanOrEqual(3);
  });

  it('the position dot stands out in its white ring', () => {
    expect(contrastRatio(map.position, map.positionRing)).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['label', 'labelHalo'],
    ['waterLabel', 'water'],
  ] as const)('map %s reads at 4.5:1 on %s', (fg, bg) => {
    expect(contrastRatio(map[fg], map[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each([undefined, 'protan', 'deutan', 'tritan'] as const)(
    'mine vs others stay apart (%s vision)',
    (cvd) => {
      expect(cvdDistance(c.mine, c.others, cvd)).toBeGreaterThanOrEqual(0.12);
    },
  );
});

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});

describe('cvdDistance', () => {
  it('collapses the classic red/green pair for deuteranopia but not for normal vision', () => {
    expect(cvdDistance('#FF0000', '#00A000')).toBeGreaterThan(0.3);
    expect(cvdDistance('#FF0000', '#00A000', 'deutan')).toBeLessThan(
      cvdDistance('#FF0000', '#00A000'),
    );
  });

  it('is zero for the same colour', () => {
    expect(cvdDistance('#19E3C6', '#19E3C6', 'tritan')).toBeCloseTo(0, 10);
  });
});
