import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createBehavior } from '../lib/scene/behavior.mjs'
import { deskHeight, seat } from '../lib/scene/interaction.mjs'

const clips = [
  'Groom',
  'Idle',
  'JumpDown',
  'JumpUp',
  'LieDown',

  'Sit',
  'SitDown',
  'Sleep',
  'Tap',
  'Turn',
  'Walk'
]

test('the local Ragdoll GLB contains a skinned body and all active clips', () => {
  const data = readFileSync(
    new URL('../public/workspace/ragdoll.glb', import.meta.url)
  )
  assert.equal(data.toString('ascii', 0, 4), 'glTF')
  assert.equal(data.readUInt32LE(8), data.length)
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
  assert.equal(gltf.nodes[0].name, 'Ragdoll')
  assert.equal(
    gltf.asset.extras.source,
    'https://mint.gg/free-3d-models/ragdoll-cat'
  )
  assert.ok(gltf.skins[0].joints.length > 20)
  const tracks = gltf.animations.map((a) => a.name)
  assert.deepEqual(tracks.sort(), clips)
  const groom = gltf.animations.find((a) => a.name === 'Groom')
  const joints = groom.channels.map((c) => gltf.nodes[c.target.node].name)
  for (const joint of ['Head', 'Neck', 'FLPaw'])
    assert.ok(joints.includes(joint))
})

const cursor = (surface, x) => ({ hit: { surface, x } })
const dt = 1 / 60

test('autonomous behavior rests most of the time and never uses the floor', () => {
  let seed = 41
  const tick = createBehavior(
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  )
  const seen = new Set()
  let lastJump = -100,
    moving = 0,
    previous = ''
  for (let i = 0; i < 36000; i++) {
    const { clip, position, phase } = tick(dt)
    assert.ok(phase >= 0 && phase <= 1)
    seen.add(clip)
    const jump = clip.startsWith('Jump')
    if (jump && previous !== clip) {
      assert.ok(i * dt - lastJump > 19)
      lastJump = i * dt
    }
    if (jump || clip === 'Walk' || clip === 'Turn') moving++
    assert.ok(position.y >= seat.y - 1e-6)
    if (!jump) assert.ok(position.y === seat.y || position.y === deskHeight)
    previous = clip
  }
  assert.ok(moving < 3600)
  for (const clip of ['Groom', 'Sit', 'Sleep', 'JumpUp', 'JumpDown', 'Walk'])
    assert.ok(seen.has(clip), clip)
})

test('a glance cannot trigger a trip, a nearby paw can tap and sleep is uninterrupted', () => {
  const tick = createBehavior(() => 0.2)
  assert.equal(tick(0.2, cursor('desk', 1)).clip, 'Sit')
  assert.equal(tick(0.45, cursor('chair', 0.48)).clip, 'Tap')
  tick(1.2)
  assert.equal(tick(12).clip, 'Sleep')
  assert.equal(tick(3, cursor('desk', 1)).clip, 'Sleep')
})

test('the cursor cannot steer flight, break speed limits or force an instant return', () => {
  const tick = createBehavior(() => 0.45)
  const reference = createBehavior(() => 0.45)
  const desk = cursor('desk', 1.96),
    chair = cursor('chair', 0.53)
  let lastSpeed = 0,
    yaw = tick(0).yaw,
    airborne = false,
    landing,
    furthest = 0
  for (let i = 0; i < 24 * 60; i++) {
    const focus =
      i < 5 * 60
        ? desk
        : i < 6 * 60
        ? cursor('desk', -2)
        : i < 11 * 60
        ? cursor('desk', 2)
        : chair
    const ref = reference(dt, focus)
    const current = tick(
      dt,
      ref.clip === 'JumpUp' && ref.phase > 0.31 ? chair : focus
    )
    const { clip, position, speed } = current
    assert.ok(Math.abs(speed) <= 1.121)
    assert.ok(Math.abs(speed - lastSpeed) <= 2.751 * dt)
    assert.ok(Math.abs(current.yaw - yaw) <= 3.001 * dt)
    lastSpeed = speed
    yaw = current.yaw
    if (clip === 'JumpUp' && position.y > deskHeight + 0.2) {
      airborne = true
      assert.ok(position.distanceTo(ref.position) < 1e-6)
    }
    if (clip === 'JumpDown' && !landing) landing = i * dt
    if (current.surface === 'desk') {
      furthest = Math.max(furthest, position.x)
      assert.ok(Math.abs(position.x) <= 1.481)
    }
  }
  assert.ok(airborne)
  assert.ok(furthest > 1.1)
  assert.ok(landing > 12 && landing < 21)
  assert.equal(tick(0).surface, 'chair')
})

test('dragging cancels a pending chase before takeoff', () => {
  const tick = createBehavior(() => 0.5)
  const desk = cursor('desk', 1)
  assert.equal(tick(0.46, desk).clip, 'SitDown')
  const pose = tick(5, null, true)
  assert.equal(pose.surface, 'chair')
  assert.equal(pose.clip, 'Sit')
})

test('descent rolls over the rim and has a much lower apex than ascent', () => {
  const tick = createBehavior(() => 0.4)
  const peaks = { JumpUp: 0, JumpDown: 0 }
  let lastZ = tick(0).position.z
  for (let i = 0; i < 60 * 13; i++) {
    const { clip, position } = tick(
      dt,
      i < 6 * 60 ? cursor('desk', 0.32) : cursor('chair', 0.13)
    )
    if (clip.startsWith('Jump')) {
      peaks[clip] = Math.max(peaks[clip], position.y - deskHeight)
      assert.ok(clip === 'JumpUp' ? position.z <= lastZ : position.z >= lastZ)
      assert.ok(Math.abs(position.z - lastZ) < 0.09)
    }
    lastZ = position.z
  }
  assert.ok(peaks.JumpUp > 0.24 && peaks.JumpUp < 0.4)
  assert.ok(peaks.JumpDown > 0 && peaks.JumpDown < 0.05)
})

test('sustained cursor movement can wake the cat and interrupt a paw swipe', () => {
  const tick = createBehavior(() => 0.2)
  assert.equal(tick(12).clip, 'Sleep')
  for (let i = 0; i < 60 * 5; i++)
    tick(dt, cursor('desk', 1 + 0.4 * Math.sin(i * 0.075)))
  assert.equal(tick(0).surface, 'desk')
  const tap = createBehavior(() => 0.2)
  assert.equal(tap(0.16, cursor('chair', 0.3)).clip, 'Tap')
  assert.equal(tap(0.35, cursor('desk', 1.5)).clip, 'SitDown')
})
