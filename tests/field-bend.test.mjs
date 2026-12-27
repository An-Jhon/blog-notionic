import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyBend } from '../lib/field-bend.mjs'

const bend = { cx: -0.64, cy: 0, ex: 0.72, ey: 0, twist: 2.26, counter: -1.91 }

test('flow stays continuous across the former first-centre cutoff', () => {
  for (let i = -10; i <= 10; i++) {
    const left = { x: bend.cx + 2.25 - 1e-6, y: i / 20 }
    const right = { x: left.x + 2e-6, y: left.y }
    applyBend(left, bend)
    applyBend(right, bend)
    assert.ok(Math.hypot(left.x - right.x, left.y - right.y) < 1e-5)
    if (i === 0) assert.ok(right.y < -0.15)
  }
})

test('culling preserves the full two-rotation curve to subpixel precision', () => {
  function rotate(p, x, y, strength, decay) {
    const r = Math.hypot(p.x - x, p.y - y)
    const angle =
      Math.atan2(p.y - y, p.x - x) + strength * Math.exp(-decay * r * r)
    return { x: x + r * Math.cos(angle), y: y + r * Math.sin(angle) }
  }
  for (let i = -400; i <= 400; i++) {
    const p = { x: i / 100, y: 0.3 * Math.sin(i / 20) }
    const first = rotate(p, bend.cx, bend.cy, bend.twist, 2.1)
    const full = rotate(first, bend.ex, bend.ey, bend.counter, 2.6)
    applyBend(p, bend)
    assert.ok(Math.hypot(p.x - full.x, p.y - full.y) < 0.00001)
  }
})
