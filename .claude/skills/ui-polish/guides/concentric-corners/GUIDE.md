# Concentric Corners

Nested rounded shapes (a button in a card, an image in a tile, a card in a sheet) look "off" when both use the
same radius. Card 12 + button 12 with 4 padding gives a 4px gap on the sides but about 6px in the corner: the two
arcs have different centres. Even Claude gets this wrong. Fix it with three rules.

## Rule 1: share the centre

Every rounded corner is a quarter circle. Make the inner one share the outer one's centre:

```
inner = outer - padding          # 12 - 4 = 8
```

The gap is then the same all the way around. It holds for any radius or padding.

## Rule 2: count the border

The outer radius is measured from the outer edge, so everything between the two edges counts, borders included:

```
inner = outer - border - padding # 12 - 1 - 4 = 7
```

A 1px border is enough to break the match if you forget it.

## Rule 3: big gaps (the exception people miss)

Subtraction only works for small gaps. With more padding the inner radius heads to 4, 2, 0, and the two corners
stop reading as a pair; a square button in a round card looks wrong.

- Never go below **half the outer radius** (12 → floor 6).
- As the gap keeps growing, ease back to the inner element's **own** radius. It's fully back once the gap reaches
  **twice the outer radius** (24 here). Beyond that the shapes are far enough apart to be designed independently.

```ts
/** Radius for an element nested inside a rounded container. */
export function concentricRadius(outer: number, gap: number, own: number): number {
  // gap = border + padding between the outer edge and the inner element
  const floor = outer / 2;
  const concentric = Math.max(outer - gap, floor);
  if (outer - gap >= floor) return concentric;        // rules 1-2
  if (gap >= outer * 2) return own;                   // far apart: own radius
  const t = (gap - (outer - floor)) / (outer * 2 - (outer - floor));
  return floor + (own - floor) * t;                   // rule 3: ease back
}
```

Put it next to the radius tokens and use it instead of hard-coded nested radii. Re-check whenever a radius,
padding or border token changes.

## Platform notes

- **iOS 26+ SwiftUI**: Apple's HIG calls this *corner concentricity* (part of the Liquid Glass redesign). Use
  `ConcentricRectangle` (with `.containerShape(...)` on the container) and the inner shape follows the container
  and the device's screen corners, adjusting live as things resize. Check the current Apple docs for the exact
  API before writing it.
- **React Native / web**: no native equivalent; use the helper above. On web, `border-radius` follows the same
  math, and continuous corners (iOS "squircle") need `borderCurve: 'continuous'` in RN (iOS only).
- Sheets and full-width cards near the screen edge should be concentric with the **device** corners too.
