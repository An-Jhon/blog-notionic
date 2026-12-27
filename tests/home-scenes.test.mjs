import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawScene, scenes } from '../lib/home-scenes.mjs'

test('each deck shows all five works exactly once, including after reload', () => {
  let state
  for (let round = 0; round < 50; round++) {
    const seen = new Set()
    for (let i = 0; i < scenes.length; i++) {
      const previous = state?.last
      state = JSON.parse(JSON.stringify(drawScene(state)))
      assert.notEqual(state.last, previous)
      seen.add(state.last)
    }
    assert.deepEqual(
      seen,
      new Set(['gravity', 'field', 'space', 'birds', 'terrain'])
    )
  }
})

test('a repeated first draw swaps with another card and preserves the deck', () => {
  const state = drawScene({ last: scenes[0], remaining: [] }, () => 0.999)
  assert.notEqual(state.last, scenes[0])
  assert.deepEqual(new Set([state.last, ...state.remaining]), new Set(scenes))
})

test('stale or malformed decks are replaced', () => {
  for (const remaining of [['silk'], ['space', 'space'], ['birds'], false]) {
    const state = drawScene({ last: 'birds', remaining })
    assert.notEqual(state.last, 'birds')
    assert.equal(state.remaining.length, scenes.length - 1)
  }
})

test('screen-space rotation follows the pointer even after a previous turn', async () => {
  const { sceneRotation } = await import('../lib/scene-rotation.mjs')
  const { Vector3 } = await import('three/src/math/Vector3.js')
  const camera = sceneRotation()
  camera.drag(0.38, -0.24)
  camera.advance(Infinity)
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1]
  ]) {
    const front = new Vector3(0, 0, 1).applyQuaternion(
      camera.view.clone().invert()
    )
    camera.drag(dx / 24, dy / 24)
    camera.advance(Infinity)
    front.applyQuaternion(camera.view)
    assert.ok(front.x * dx + front.y * dy > 0.25)
    assert.ok(Math.abs(front.x * dy - front.y * dx) < 1e-8)
    camera.click(dx / 4, dy / 4)
    camera.advance(Infinity)
    const clicked = new Vector3(0, 0, 1).applyQuaternion(camera.view)
    assert.ok(clicked.x * dx + clicked.y * dy > 0)
  }
})
