// Reuse the same point for every sample. Each rotation decays around its
// own centre, so the second can still be strong far beyond the first.
export function applyBend(point, { cx, cy, ex, ey, twist, counter }) {
  const dx = point.x - cx
  const dy = point.y - cy
  const r2 = dx * dx + dy * dy
  // Skip only negligible rotations (exp(-14.7) or smaller).
  if (r2 < 7) {
    const theta = twist * Math.exp(-2.1 * r2)
    const c = Math.cos(theta)
    const s = Math.sin(theta)
    point.x = cx + c * dx - s * dy
    point.y = cy + s * dx + c * dy
  }
  const ax = point.x - ex
  const ay = point.y - ey
  const a2 = ax * ax + ay * ay
  if (a2 < 6) {
    const beta = counter * Math.exp(-2.6 * a2)
    const c = Math.cos(beta)
    const s = Math.sin(beta)
    point.x = ex + c * ax - s * ay
    point.y = ey + s * ax + c * ay
  }
}
