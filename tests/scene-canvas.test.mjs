import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resizeSceneCanvas } from '../lib/scene-canvas.mjs'

test('canvas uses native resolution on small screens and avoids duplicate allocation', () => {
  const canvas = { clientWidth: 390, clientHeight: 840 }
  assert.equal(resizeSceneCanvas(canvas, 2), 2)
  assert.deepEqual([canvas.width, canvas.height], [780, 1680])
  assert.equal(resizeSceneCanvas(Object.freeze(canvas), 2), 0)
})

test('large canvases stay within the pixel budget with rounded dimensions', () => {
  for (const [clientWidth, clientHeight] of [
    [1440, 900],
    [3840, 2160],
    [900, 1440]
  ]) {
    const canvas = { clientWidth, clientHeight }
    const ratio = resizeSceneCanvas(canvas, 2)
    assert.ok(ratio < 2 && ratio > 0)
    assert.ok(Math.abs(canvas.width * canvas.height - 3200000) < 3000)
    assert.ok(
      Math.abs(canvas.width / canvas.height - clientWidth / clientHeight) <
        0.002
    )
  }
})
