import test from 'node:test'
import assert from 'node:assert/strict'
import { getCentralLight } from '../lib/fluid/light-bounds.mjs'

test('the entire name and subtitle stay inside the fully illuminated core at desktop and phone sizes', () => {
  for (const [width, height, identity] of [
    [1104, 650, { x: 302, y: 230, width: 500, height: 190 }],
    [343, 680, { x: 25, y: 260, width: 293, height: 130 }]
  ]) {
    const light = getCentralLight(width, height, identity)
    for (const x of [identity.x - 16, identity.x + identity.width + 16]) {
      for (const y of [identity.y - 16, identity.y + identity.height + 16]) {
        const distance = Math.hypot(
          (x / width - light.center[0]) / light.radius[0],
          (1 - y / height - light.center[1]) / light.radius[1]
        )
        assert.ok(distance < 1, 'the whole identity, with padding, must remain fully visible')
      }
    }
  }
})

test('the fixed light follows the identity when the scene layout changes', () => {
  const light = getCentralLight(1000, 600, { x: 100, y: 60, width: 200, height: 120 })
  assert.deepEqual(light.center, [0.2, 0.8])
})

test('a scene without layout dimensions does not produce invalid shader coordinates', () => {
  assert.equal(getCentralLight(0, 0, { x: 0, y: 0, width: 0, height: 0 }), null)
})
