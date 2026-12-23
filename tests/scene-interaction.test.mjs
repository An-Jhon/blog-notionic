import test from 'node:test'
import assert from 'node:assert/strict'
import { createBehavior } from '../lib/scene/behavior.mjs'
import { PerspectiveCamera, Vector3 } from 'three'
import {
  homeAzimuth,
  surfaceAt,
  pointerRay,
  lowAngle,
  seat,
  deskHeight
} from '../lib/scene/interaction.mjs'

test('screen coordinates map to desk, cushion and air in the low front view and after orbiting', () => {
  const bounds = { width: 1600, height: 1157, left: 304, top: 88 }
  const camera = new PerspectiveCamera(
    31,
    bounds.width / bounds.height,
    0.1,
    150
  )
  const target = new Vector3(0, 1.47, 0.51)
  const project = pointerRay(camera)
  for (const azimuth of [0, homeAzimuth, 1.2, Math.PI]) {
    camera.position.setFromSphericalCoords(14, lowAngle, azimuth).add(target)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const at = (x, y, z) => {
      const p = new Vector3(x, y, z).project(camera)
      return project(
        {
          clientX: bounds.left + ((p.x + 1) * bounds.width) / 2,
          clientY: bounds.top + ((1 - p.y) * bounds.height) / 2
        },
        bounds
      ).hit
    }
    const hit = at(-1.2, deskHeight, 0.6)
    assert.equal(hit.surface, 'desk')
    assert.ok(Math.abs(hit.x + 1.2) < 1e-6)
    assert.equal(at(seat.x, seat.y, seat.z).surface, 'chair')
    assert.equal(at(0, 4, 0), null)
  }
})

test('moving above the desk in the home view leads the cat both ways and back to the chair', () => {
  const bounds = { width: 1600, height: 1157, left: 304.5, top: 88 }
  const camera = new PerspectiveCamera(
    31,
    bounds.width / bounds.height,
    0.1,
    150
  )
  const target = new Vector3(0, 1.47, 0.51)
  camera.position.setFromSphericalCoords(14, lowAngle, homeAzimuth).add(target)
  camera.lookAt(target)
  const project = pointerRay(camera)
  const tick = createBehavior(() => 0.35)
  const guide = (x, y, seconds) => {
    for (let i = 0; i < seconds * 30; i++) {
      const focus = project(
        { clientX: x + Math.sin(i * 0.15) * 20, clientY: y },
        bounds
      )
      if (y === 465) {
        assert.equal(surfaceAt(focus.ray), null)
        assert.equal(focus.hit.surface, 'desk')
      }
      tick(1 / 30, focus)
    }
    return tick(0)
  }
  assert.ok(guide(1450, 465, 5).position.x > 1.4)
  assert.ok(guide(780, 465, 5).position.x < -1.4)
  assert.equal(guide(1010, 760, 7).surface, 'chair')
})
