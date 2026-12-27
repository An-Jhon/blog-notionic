import test from 'node:test'
import assert from 'node:assert/strict'
import { createOrbits, ringFrames, tidalField } from '../lib/three-body.mjs'

test('three rings exchange neighbours without escaping or drifting off centre', () => {
  const { advance, bodies } = createOrbits()
  const encounters = new Set()
  let separated = 0
  for (let i = 0; i < 1800; i++) {
    advance(0.0555)
    for (const axis of ['x', 'y', 'z']) {
      assert.ok(Math.abs(bodies.reduce((sum, b) => sum + b[axis], 0)) < 1e-8)
    }
    let nearest = Infinity
    bodies.forEach((a, i) => {
      const b = bodies[(i + 1) % 3]
      assert.ok(Math.hypot(a.x, a.y, a.z) < 1.4)
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
      nearest = Math.min(nearest, d)
      if (d < 0.45) encounters.add(i)
    })
    if (nearest > 0.55) separated++
  }
  assert.equal(encounters.size, 3)
  assert.ok(separated > 900)
})

test('each pair stays linked as the three orbital planes tip independently', () => {
  const { bodies, advance } = createOrbits()
  for (let i = 0; i < 7200; i++) {
    const rings = ringFrames(bodies, i * 0.075)
    rings.forEach((a, j) => {
      const b = rings[(j + 1) % 3]
      const dot = a.normal.reduce((sum, n, k) => sum + n * b.normal[k], 0)
      assert.ok(Math.abs(dot) < Math.cos(Math.PI / 4))
      assert.deepEqual(a.u, b.v)
      // Plane intersections cut alternating endpoints on the shared axis.
      const da = Math.sqrt(1 - a.shiftV ** 2)
      const db = Math.sqrt(1 - b.shiftU ** 2)
      const left = a.length * (a.shiftU - da)
      const right = b.breadth * (db - b.shiftV)
      assert.ok(b.breadth * (-db - b.shiftV) < left && left < 0)
      assert.ok(0 < right && right < a.length * (a.shiftU + da))
    })
    advance(0.075 * 0.74)
  }
})

test('every ring stretches and contracts independently', () => {
  const { bodies, advance } = createOrbits()
  const ratios = [[], [], []]
  for (let i = 0; i < 120; i++) {
    ringFrames(bodies, i * 0.075).forEach(({ length, breadth }, j) =>
      ratios[j].push(length / breadth)
    )
    advance(0.0555)
  }
  for (const series of ratios) {
    assert.ok(Math.max(...series) > 1.4)
    assert.ok(Math.min(...series) < 0.72)
  }
})

test('tidal pull is local, bounded and continuous across each seam', () => {
  const rings = ringFrames(createOrbits().bodies, 0)
  const fields = tidalField(rings)
  for (const field of fields) {
    assert.deepEqual(field.slice(0, 3), field.slice(-3))
    assert.ok(field.some((x) => Math.abs(x) > 0.001))
    assert.ok(field.every((x) => Math.abs(x) < 0.34))
  }
  assert.ok(tidalField([rings[0]])[0].every((x) => x === 0))
})
