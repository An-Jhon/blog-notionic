const { sin, cos, exp } = Math

// The flow axis u always advances. Modulate spacing across the stream
// without reversing lane order, even in the densest parts of a bend.
export function flowHeight(u, lane, t) {
  const phase = 2.32 * u - 0.48 * t + 0.52 * sin(1.24 * u + 0.31 * t)
  const spine =
    0.29 * sin(phase) +
    0.115 * sin(1.37 * u + 0.37 * t) +
    0.042 * sin(4.13 * u - 0.28 * t)
  const width = 0.91 + 0.24 * cos(1.85 * u + 0.29 * t)
  const drift = 1.12 * u - 0.34 * t
  // Minimum derivative in lane is 0.67 - 0.36 - 0.19 > 0.
  return (
    spine +
    width * lane +
    0.06 * sin(6 * lane + drift) +
    0.01 * sin(19 * lane - drift)
  )
}

// Only pull across the stream. At full strength the derivative is >= 0.78.
export function pullHeight(h, distance, pointerHeight, influence) {
  const d = h - pointerHeight
  return h - d * influence * 0.22 * exp(-17 * (distance * distance + d * d))
}
