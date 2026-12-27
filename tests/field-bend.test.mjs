import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flowHeight, pullHeight } from '../lib/field-bend.mjs'

test('flow lanes stay ordered across bends, distant pans and pointer attraction', () => {
  for (const t of [0, 3, 10.224, 18, 24, 75, 1024]) {
    for (const pan of [-1000, -2.8, 0, 2.8, 1000]) {
      for (let i = -160; i <= 160; i += 4) {
        const u = pan + i / 80
        let previous = -Infinity
        let previousPulled = -Infinity
        for (let j = -60; j <= 60; j++) {
          const h = flowHeight(u, j / 100, t)
          const pulled = pullHeight(h, 0, 0.1, 1)
          assert.ok(h > previous)
          assert.ok(pulled > previousPulled)
          previous = h
          previousPulled = pulled
        }
      }
    }
  }
})

test('flow advances along the desktop and mobile viewing directions without turning back', () => {
  for (const lane of [-0.6, -0.3, 0, 0.3, 0.6]) {
    for (let i = -800; i < 800; i++) {
      const u = i / 80
      const h = flowHeight(u, lane, 10.224)
      const next = flowHeight(u + 1 / 80, lane, 10.224)
      const slope = (next - h) * 80
      assert.ok(Math.cos(0.22) + slope * Math.sin(0.22) > 0)
      assert.ok(-Math.sin(1.06) + slope * Math.cos(1.06) < 0)
    }
  }
})
