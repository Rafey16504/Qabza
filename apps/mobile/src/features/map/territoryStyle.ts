// How territory looks. Mine vs others differ by outline (solid and thick vs dashed), not by colour alone.
// Colours are placeholders until the design system (step 16); outlines keep ≥3:1 against the Outdoors basemap.
export const territoryStyle = {
  mine: {
    fill: '#E8590C',
    fillOpacity: 0.3,
    line: '#B33F00',
    lineWidth: 3,
    dashed: false,
    swatchFill: '#F9C9AE',
  },
  others: {
    fill: '#5F3DC4',
    fillOpacity: 0.22,
    line: '#4527A0',
    lineWidth: 2,
    dashed: true,
    swatchFill: '#D3C9F0',
  },
} as const;
