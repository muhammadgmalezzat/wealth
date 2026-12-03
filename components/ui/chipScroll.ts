// Pure geometry for a horizontally scrolling chip row (unit-tested). The app lays rows out right-to-left by hand
// (`row-reverse`, no I18nManager), so the first chip sits at the RIGHT end of the content and the ScrollView starts at
// offset 0 = the left end; the selected chip is brought into view by an explicit offset.

// The scroll offset that centres a chip at [x, x + width) of content `contentWidth` in a viewport `viewportWidth`,
// clamped to what can be scrolled. Never NaN: unknown sizes give 0.
export function chipScrollOffset(x: number, width: number, viewportWidth: number, contentWidth: number): number {
  if (![x, width, viewportWidth, contentWidth].every(Number.isFinite) || viewportWidth <= 0) return 0;
  const max = Math.max(0, contentWidth - viewportWidth);
  const centred = x + width / 2 - viewportWidth / 2;
  return Math.min(max, Math.max(0, centred));
}
