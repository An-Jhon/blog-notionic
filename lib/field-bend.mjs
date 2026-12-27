const { sin, cos, exp, abs } = Math
export const resolution = 80
const lanes = 16
export const span = 2.8

function createBends(left, right, travel, t) {
  const blend = Math.min(1, abs(travel) / 1.25)
  const bends = []
  const end = Math.ceil(right / span) + 1
  for (let n = Math.floor(left / span) - 1; n <= end; n++) {
    if (n !== 0 && !blend) continue
    const time = t + n * 7.39,
      pos = n * span
    const cx = -0.45 + 0.19 * sin(time * 0.45),
      cy = 0.13 * cos(time * 0.53)
    const ex = 0.59 + 0.13 * cos(time * 0.3),
      ey = -0.04 - 0.13 * sin(time * 0.42)
    const twist = 1.67 + 0.59 * sin(0.59 * time),
      counter = -(1.52 + 0.39 * cos(0.51 * time))

    const weight = n === 0 ? 1 : blend * (0.88 + 0.12 * cos(n * 4.23))
    bends.push({
      cx: cx + pos,
      cy,
      ex: ex + pos,
      ey,
      twist: twist * weight,
      counter: counter * weight
    })
  }
  return bends
}

// Reuse the same point for every sample. Each rotation decays around its
// own centre, so the second can still be strong far beyond the first.
function applyBend(point, { cx, cy, ex, ey, twist, counter }) {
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

// Sample the original paired rotations on a small set of guide curves.
// Only the visual spacing of the strands varies within each guide interval.
export function createField() {
  let heights, x, y, lower, start, size
  const point = { x: 0, y: 0 }
  function update(left, right, travel, t) {
    start = Math.floor(left * resolution) - 48
    size = Math.ceil(right * resolution) + 48 - start + 1
    // Include the neighbourhood swept by a turn outside the visible area.
    const count = size + 2 * resolution
    if (!x || x.length < count) {
      x = new Float64Array(count)
      y = new Float64Array(count)
      lower = new Float64Array(count)
      heights = new Float64Array(size * (lanes + 1))
    }
    const bends = createBends(left - 2, right + 2, travel, t)
    for (let row = 0; row <= lanes; row++) {
      const v = row / lanes - 0.5
      for (let i = 0; i < count; i++) {
        const u = (start + i) / resolution - 1
        point.x = u
        point.y =
          v * 0.78 +
          0.12 * sin(2.8 * u + 0.52 * t + v * 2) +
          0.08 * v * cos(6 * u + t * 0.3)
        for (const bend of bends) {
          if (point.x > bend.cx - 2.7 && point.x < bend.ex + 2.5)
            applyBend(point, bend)
        }
        x[i] = point.x
        y[i] = point.y
      }
      // Forward and backward bounds agree wherever the original curve
      // advances. Split corrections across both shoulders of a hairpin.
      lower[0] = x[0]
      for (let i = 1; i < count; i++) {
        const step = 0.001 + 0.34 * abs(y[i] - y[i - 1])
        lower[i] = Math.max(x[i], lower[i - 1] + step)
      }
      let upper = x[count - 1]
      for (let i = count - 2; i >= 0; i--) {
        const step = 0.001 + 0.34 * abs(y[i + 1] - y[i])
        upper = Math.min(x[i], upper - step)
        x[i] = (upper + lower[i]) / 2
      }
      let i = 1
      for (let k = 0; k < size; k++) {
        const u = (start + k) / resolution
        while (i < count - 1 && x[i] < u) i++
        heights[row * size + k] =
          y[i - 1] + ((y[i] - y[i - 1]) * (u - x[i - 1])) / (x[i] - x[i - 1])
      }
    }
    // Maintain strict order at each shared knot, including compressed turns.
    const gap = 0.15 / lanes
    for (let k = 0; k < size; k++) {
      lower[0] = heights[k]
      for (let j = 1; j <= lanes; j++)
        lower[j] = Math.max(heights[j * size + k], lower[j - 1] + gap)
      let upper = Infinity
      for (let j = lanes; j >= 0; j--) {
        const index = j * size + k
        upper = Math.min(heights[index], upper - gap)
        heights[index] = (upper + lower[j]) / 2
      }
    }
    // Three short box filters round off corrected turns. Shared positive
    // weights preserve lane order. Reuse the projection scratch buffer.
    const radius = 4
    for (let row = 0; row <= lanes; row++) {
      const offset = row * size
      for (let pass = 0; pass < 3; pass++) {
        let sum = 0
        for (let k = 0; k < size; k++) {
          sum += heights[offset + k]
          if (k > 2 * radius) sum -= heights[offset + k - 2 * radius - 1]
          if (k >= 2 * radius) lower[k - radius] = sum / (2 * radius + 1)
        }
        for (let k = radius; k < size - radius; k++)
          heights[offset + k] = lower[k]
      }
    }
  }
  function height(k, lane) {
    const row = lane * lanes
    const j = Math.min(lanes - 1, Math.floor(row))
    const index = j * size + (k - start)
    return heights[index] + (heights[index + size] - heights[index]) * (row - j)
  }
  return { update, height }
}

// Only pull across the stream. At full strength the derivative is >= 0.78.
export function pullHeight(h, distance, pointerHeight, influence) {
  const d = h - pointerHeight
  return h - d * influence * 0.22 * exp(-17 * (distance * distance + d * d))
}

// Keep the original density bands with amplitudes small enough that
// the derivative stays positive (0.068 * 7 + 0.013 * 29 < 1).
export function band(v, t) {
  return v + 0.068 * sin(7 * v + t * 0.41) + 0.013 * sin(29 * v + t * 0.48)
}
