// Equal masses, initially close to a figure-eight encounter. The small
// out-of-plane velocities and softened gravity break exact periodicity.
export function createOrbits() {
  const bodies = [
    { x: -0.82, y: 0.23, z: -0.16, vx: 0.36, vy: 0.38, vz: 0.15 },
    { x: 0, y: 0, z: 0.18, vx: -0.74, vy: -0.77, vz: -0.12 },
    { x: 0.82, y: -0.23, z: -0.02, vx: 0.38, vy: 0.39, vz: -0.03 }
  ]
  function kick(dt) {
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]
        const x = b.x - a.x,
          y = b.y - a.y,
          z = b.z - a.z
        const d2 = x * x + y * y + z * z
        // A soft outer spring keeps escaping pairs in the composition.
        const f =
          dt * (0.56 / (d2 + 0.16) ** 1.5 + 1.8 * Math.max(0, d2 - 2.45))
        a.vx += x * f
        a.vy += y * f
        a.vz += z * f
        b.vx -= x * f
        b.vy -= y * f
        b.vz -= z * f
      }
    }
  }
  // Fixed-step leapfrog keeps motion independent of rendering cadence.
  let remainder = 0
  const step = 1 / 240
  return {
    bodies,
    advance(dt) {
      remainder += dt
      while (remainder >= step) {
        kick(step / 2)
        for (const a of bodies) {
          a.x += step * a.vx
          a.y += step * a.vy
          a.z += step * a.vz
        }
        kick(step / 2)
        remainder -= step
      }
    }
  }
}

function unit(x, y, z) {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

function intersection([x, y, z], [a, b, c]) {
  return unit(y * c - z * b, z * a - x * c, x * b - y * a)
}

// Each plane tips independently within a cone about a different axis.
// The three lines where pairs of planes intersect remain well separated.
export function ringFrames(bodies, t) {
  const phases = [0.85 * t, -0.97 * t + 2.1, 1.09 * t + 4.2]
  const normals = bodies.map(({ x, y, z }, i) => {
    const phase = phases[i]
    const a = 0.21 * Math.sin(phase) + 0.14 * Math.tanh(y)
    const b = 0.19 * Math.cos(1.23 * phase) + 0.16 * Math.tanh(z + x)
    return i === 0 ? unit(1, a, b) : i === 1 ? unit(b, 1, a) : unit(a, b, 1)
  })
  const lines = normals.map((normal, i) =>
    intersection(normal, normals[(i + 1) % 3])
  )
  return bodies.map(({ x, y, z }, i) => {
    const phase = phases[i]
    const strain =
      0.165 * Math.sin(t * (1.54 + 0.12 * i) + 2.1 * i + 0.6 * y) +
      0.055 * Math.tanh(x - z)
    const size = 0.755 + 0.025 * Math.sin(phase + z)
    // On each shared line one ellipse is offset forward and the other
    // backward, so their endpoints interleave even at maximum stretch.
    return {
      phase,
      normal: normals[i],
      u: lines[i],
      v: lines[(i + 2) % 3],
      length: size + strain,
      breadth: size - strain,
      shiftU: 0.425 + 0.04 * Math.tanh(y + z),
      shiftV: 0.425 + 0.04 * Math.tanh(x - z)
    }
  })
}

// Sample each centreline once per frame. Only the surrounding cloud is drawn
// towards a neighbouring arc, so the linked centre curves remain continuous.
export function tidalField(frames, samples = 64) {
  const field = frames.map(
    ({ u, v, shiftU, shiftV, length, breadth, phase }) => {
      const points = []
      for (let j = 0; j < samples; j++) {
        const a = (j * 2 * Math.PI) / samples
        const du = Math.cos(a) + shiftU,
          dv = Math.sin(a) - shiftV
        const shape = arcShape(du, dv, a, phase)
        points.push(
          u.map((n, k) => shape * (length * du * n + breadth * dv * v[k]))
        )
      }
      return { points, pull: new Float32Array((samples + 1) * 3) }
    }
  )
  for (const ring of field) {
    ring.points.forEach(([x, y, z], j) => {
      for (const other of field) {
        if (ring === other) continue
        let sum = 0,
          dx = 0,
          dy = 0,
          dz = 0
        for (const p of other.points) {
          const a = p[0] - x,
            b = p[1] - y,
            c = p[2] - z
          const proximity = Math.max(0, 1 - (a * a + b * b + c * c) / 0.36)
          const weight = proximity * proximity
          sum += weight
          dx += weight * a
          dy += weight * b
          dz += weight * c
        }
        const strength = 0.28 / (2 + sum)
        ring.pull[j * 3] += strength * dx
        ring.pull[j * 3 + 1] += strength * dy
        ring.pull[j * 3 + 2] += strength * dz
      }
    })
    ring.pull.copyWithin(samples * 3, 0, 3)
  }
  return field.map((r) => r.pull)
}

export function arcShape(du, dv, a, phase) {
  const wave = 2 * a - phase * 1.31 + 0.52 * Math.sin(3 * a + phase)
  return 1 + 0.28 * du * dv * Math.sin(wave)
}
