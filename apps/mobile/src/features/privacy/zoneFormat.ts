/** "200 m", "1 km". */
export function formatZoneRadius(radiusM: number): string {
  return radiusM >= 1000 && radiusM % 1000 === 0
    ? `${String(radiusM / 1000)} km`
    : `${String(radiusM)} m`;
}

/** A zone's name: its label, or "Zone 2" by position when it has none. */
export function zoneName(label: string | null, index: number): string {
  return label ?? `Zone ${String(index + 1)}`;
}
