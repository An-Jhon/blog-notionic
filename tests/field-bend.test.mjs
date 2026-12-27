import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  band,
  createField,
  pullHeight,
  resolution
} from '../lib/field-bend.mjs'

test('the original central pair produces two broad opposing turns', () => {
  const field = createField()
  field.update(-2, 2, 0, 0)
  assert.ok(field.height(-0.75 * resolution, 0.5) < -0.3)
  assert.ok(field.height(0.25 * resolution, 0.5) > 0.55)
  assert.ok(field.height(1.25 * resolution, 0.5) < -0.35)
})

test('density bands stay ordered across all 1370 strands', () => {
  for (let t = 0; t < 100; t += 0.25) {
    let previous = -Infinity
    for (let i = 0; i < 1370; i++) {
      const lane = band(i / 1369 - 0.5, t)
      assert.ok(lane > previous)
      previous = lane
    }
  }
})

test('shared knots preserve lane order and forward motion during drag and attraction', () => {
  const field = createField()
  for (const t of [0, 3, 10.224, 18, 24, 75, 1024]) {
    for (const pan of [-1000, -2.8, 0, 0.54, 2.8, 1000]) {
      const extent = t === 3 ? 4 : 2
      field.update(pan - extent, pan + extent, -pan, t)
      for (let i = -extent * resolution; i <= extent * resolution; i++) {
        const k = Math.round(pan * resolution) + i
        const d = i / resolution
        let previous = -Infinity
        let previousPulled = -Infinity
        for (let j = 0; j <= 32; j++) {
          const h = field.height(k, j / 32)
          const pulled = pullHeight(h, d, 0.1, 1)
          assert.ok(h > previous && pulled > previousPulled)
          previous = h
          previousPulled = pulled
          const next = field.height(k + 1, j / 32)
          const slope =
            (pullHeight(next, d + 1 / resolution, 0.1, 1) - pulled) * resolution
          assert.ok(Math.cos(0.22) + slope * Math.sin(0.22) > 0)
          assert.ok(-Math.sin(1.32) + slope * Math.cos(1.32) < 0)
        }
      }
    }
  }
})
