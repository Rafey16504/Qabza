import { describe, expect, it } from 'vitest';

import { largeFromFontScale, tileBasis } from './tileBasis';

describe('tileBasis', () => {
  it('grows with the font scale below large text', () => {
    expect(tileBasis(140, 1)).toEqual({ flexBasis: 140 });
    expect(tileBasis(140, 1.15)).toEqual({ flexBasis: 161 });
  });

  it('takes the whole row from large text up', () => {
    expect(tileBasis(140, largeFromFontScale)).toEqual({ flexBasis: '100%' });
    expect(tileBasis(140, 2)).toEqual({ flexBasis: '100%' });
  });
});
