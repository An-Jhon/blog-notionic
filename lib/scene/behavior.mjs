import { MathUtils, Vector3 } from 'three'
import { lanes, deskHeight } from './interaction.mjs'

const { clamp } = MathUtils
export const catScale = 0.785
const walkSpeed = 1.12
const acceleration = 2.75
const turnRate = 3.0
const chairFacing = lanes.chair.yaw
const center = lanes.chair.gate
function point(surface, distance) {
  const lane = lanes[surface]
  return new Vector3(
    lane.x + distance * Math.sin(lane.yaw),
    lane.y,
    lane.z + distance * Math.cos(lane.yaw)
  )
}
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
const other = (surface) => (surface === 'chair' ? 'desk' : 'chair')

// 2.24 scene units correspond to a 75 cm desk. Flight time follows from the
// two heights and a chosen apex. Neither the cursor nor frame rate can steer it.
function leap(surface) {
  const destination = other(surface)
  const start = point(surface, lanes[surface].gate)
  const end = point(destination, lanes[destination].gate)
  const gravity = (9.81 * deskHeight) / 0.75
  const up = surface === 'chair'
  // The trunk already has momentum at toe-off. On descent it rolls over
  // the edge with very little upward impulse. Distances match the IK keys.
  const push = up ? 0.16 : 0.2
  const brake = 0.18
  const takeoffHeight = up ? 0.115 : 0.012
  const contactHeight = up ? 0.08 : 0.125
  const apex = up ? end.y + 0.32 : start.y + 0.024
  const rise = Math.sqrt((2 * (apex - start.y - takeoffHeight)) / gravity)
  const fall = Math.sqrt((2 * (apex - end.y - contactHeight)) / gravity)
  const flight = rise + fall
  const length = start.distanceTo(new Vector3(end.x, start.y, end.z))
  const speed = (length - push - brake) / flight
  const prepare = up ? 0.295 : 0.34
  const settle = up ? 0.245 : 0.28
  return {
    start,
    end,
    destination,
    gravity,
    flight,
    prepare,
    settle,
    length,
    speed,
    push,
    brake,
    takeoffHeight,
    contactHeight,
    rise,
    yaw: Math.atan2(end.x - start.x, end.z - start.z)
  }
}
const jumps = { chair: leap('chair'), desk: leap('desk') }

export function createBehavior(random = Math.random) {
  const between = (min, max) => min + random() * (max - min)
  let surface = 'chair',
    distance = center,
    yaw = chairFacing,
    speed = 0
  let state = 'Sit',
    age = 0,
    duration = between(8, 12),
    phase = 0
  let goal = null,
    stride = 0,
    nextTrip = between(50, 90),
    cooldown = 0
  let lastFocus = null,
    still = 0,
    interest = 0,
    dwell = 0,
    pawDelay = 0,
    lost = 0,
    pending = 0,
    wakeInterest = 0
  let look = null
  const position = point(surface, distance)
  function enter(next, seconds = Infinity) {
    state = next
    duration = seconds
    age = 0
    phase = 0
  }
  function sit() {
    enter('Sit', between(6, 13))
  }
  // Standing up and waking use the same clips as sitting and lying down,
  // sampled backwards. A change of mind should preserve the current pose.
  function reverse(next, seconds, progress = 1) {
    enter(next, seconds)
    phase = 1 - clamp(progress, 0, 1)
    age = phase * duration
  }
  function attention(dt, focus) {
    still = focus && focus !== lastFocus ? 0 : still + dt
    const tracking = focus && still < 7
    if (tracking) look = focus.ray
    interest = clamp(interest + (tracking ? dt * 8 : -dt * 1.5), 0, 1)
    if (!interest) look = null
    const target = tracking && focus.hit
    dwell = target
      ? target.surface === lastFocus?.hit?.surface
        ? dwell + dt
        : dt
      : 0
    lost = target ? 0 : lost + dt
    lastFocus = focus
    return target
  }
  function pursue(target) {
    const same = target.surface === surface
    if (!same && cooldown > 0) return
    const lane = lanes[target.surface]
    // Stop within reach of the cursor, keeping all feet on the surface.
    const gap = target.x - (same ? distance : lane.gate)
    const reach = target.surface === 'chair' ? 0.1 : 0.19
    const x = clamp(
      target.x - Math.sign(gap) * Math.min(reach, Math.abs(gap)),
      -lane.limit,
      lane.limit
    )
    if (
      same &&
      !goal &&
      (Math.abs(x - distance) < 0.055 || (gap > 0 && gap < 0.48))
    ) {
      if (
        state === 'Sit' &&
        still < 0.75 &&
        pawDelay <= 0 &&
        Math.abs(gap) < 0.64 &&
        gap > -0.16
      ) {
        enter('Tap', 1.06)
        pawDelay = between(3, 6)
      }
      return
    }
    if (same && goal?.surface === surface && Math.abs(goal.x - x) < 0.035)
      return
    goal = { surface: target.surface, x, chase: true }
    pending = 0
  }
  function rest() {
    if (nextTrip <= 0) {
      goal = {
        surface: other(surface),
        x: surface === 'chair' ? between(0.94, 1.44) : center
      }
    } else if (surface === 'chair' && random() < 0.46) enter('LieDown', 2.5)
    else if (random() < 0.83) enter('Groom', between(4.5, 5.4))
    else sit()
  }
  function turnTo(angle, dt) {
    let change = wrap(angle - yaw)
    // On a half turn face the open side, away from the chair back.
    if (surface === 'chair' && Math.abs(change) > Math.PI - 0.01)
      change = Math.cos(yaw - chairFacing) > 0 ? Math.PI : -Math.PI
    // At either end of the desk, turn towards the viewer, clear of the books.
    if (surface === 'desk' && Math.abs(change) > Math.PI - 0.01)
      change = Math.sin(yaw) > 0 ? -Math.PI : Math.PI
    const step = clamp(change, -turnRate * dt, turnRate * dt)
    yaw += step
    stride += Math.abs(step) / 2.2
    if (Math.abs(change) > 0.008) {
      if (state !== 'Turn') enter('Turn')
      phase = stride % 1
      return false
    }
    return true
  }
  function travel(dt) {
    const lane = lanes[surface]
    const crossing = goal && goal.surface !== surface
    const destination = crossing ? lane.gate : goal?.x ?? distance
    const gap = destination - distance
    if (Math.abs(gap) > 0.001 || speed !== 0) {
      const direction = Math.abs(gap) < 0.001 ? 0 : Math.sign(gap)
      const heading = lane.yaw + (direction < 0 ? Math.PI : 0)
      const braking = speed && (speed * direction <= 0 || !goal)
      if (!braking && !turnTo(heading, dt)) return
      // Budget an extra integration step for braking. A target can reverse or
      // move behind us before we have enough room to stop.
      const margin = acceleration * dt
      const stopSpeed =
        Math.sqrt(margin * margin + 2 * acceleration * Math.abs(gap)) - margin
      const wanted = braking ? 0 : direction * Math.min(walkSpeed, stopSpeed)
      const previous = speed
      speed += clamp(wanted - speed, -acceleration * dt, acceleration * dt)
      const step = (previous + speed) * 0.5 * dt
      distance = clamp(distance + step, -lane.limit, lane.limit)
      stride += Math.abs(step) / (0.71 * catScale)
      position.copy(point(surface, distance))
      if (state !== 'Walk') enter('Walk')
      phase = stride % 1
      return
    }
    speed = 0
    if (crossing) {
      const jump = jumps[surface]
      if (turnTo(jump.yaw, dt)) {
        distance = lane.gate
        position.copy(jump.start)
        enter('Jump', jump.prepare + jump.flight + jump.settle)
      }
    } else {
      // Stay on the feet a moment. New targets can immediately start the
      // next stride rather than waiting for a complete sit/stand cycle.
      if (goal?.chase && pending < 0.68) {
        pending += dt
        if (state !== 'Idle') enter('Idle', 0)
        phase = age / 3.8
        return
      }
      if (!turnTo(surface === 'chair' ? chairFacing : 0.92, dt)) return
      goal = null
      enter('SitDown', 1.22)
    }
  }
  function jump() {
    const path = jumps[surface]
    const {
      prepare,
      flight,
      settle,
      start,
      end,
      length,
      speed,
      gravity,
      rise,
      push,
      brake
    } = path
    const t = age - prepare
    let along, height
    if (t < 0) {
      const u = age / prepare
      phase = 0.3 * u
      // Ease in to the horizontal and vertical takeoff velocities.
      along = push * Math.pow(u, (speed * prepare) / push)
      height =
        start.y +
        path.takeoffHeight *
          Math.pow(u, (gravity * rise * prepare) / path.takeoffHeight)
    } else if (t < flight) {
      phase = 0.3 + (0.44 * t) / flight
      along = push + speed * t
      height = start.y + path.takeoffHeight + gravity * t * (rise - 0.5 * t)
    } else {
      const u = clamp((t - flight) / settle, 0, 1)
      phase = 0.74 + 0.26 * u
      along = length - brake * Math.pow(1 - u, (speed * settle) / brake)
      height =
        end.y +
        path.contactHeight *
          Math.pow(
            1 - u,
            (gravity * (flight - rise) * settle) / path.contactHeight
          )
    }
    position.lerpVectors(start, end, along / length)
    position.y = height
    if (age >= duration) {
      surface = path.destination
      distance = lanes[surface].gate
      position.copy(path.end)
      cooldown = between(1.45, 2.2)
      nextTrip = surface === 'desk' ? between(20, 42) : between(55, 95)
      enter('Idle', 0.12)
    }
  }
  function tick(dt, focus, dragging) {
    age += dt
    cooldown -= dt
    nextTrip -= dt
    pawDelay -= dt
    const target = attention(dt, focus)
    const mobile = [
      'Sit',
      'Tap',
      'Turn',
      'Walk',
      'Stand',
      'Idle',
      'SitDown'
    ].includes(state)
    if (mobile && target && dwell > (target.surface === surface ? 0.065 : 0.21))
      pursue(target)
    if (mobile && goal?.chase && (dragging || lost > 1.2)) goal = null
    phase = duration ? age / duration : 0
    switch (state) {
      case 'Sit':
        phase = (age / 7.8) % 1
        if (age >= duration && !goal && interest < 0.2 && !dragging) rest()
        if (goal) enter('Stand', goal.chase ? 0.48 : 0.85)
        break
      case 'Tap':
        if (goal) enter('Stand', 0.48)
        else if (age >= duration) sit()
        break
      case 'SitDown':
        if (goal) reverse('Stand', 0.48, phase)
        else if (age >= duration) sit()
        break
      case 'Stand':
        if (age >= duration) enter('Idle', 0.06)
        break
      case 'Idle':
        phase = age / 3.8
        if (age >= duration) travel(dt)
        break
      case 'Walk':
      case 'Turn':
        travel(dt)
        break
      case 'Jump':
        jump()
        break
      case 'Groom':
        if (age >= duration || (target && dwell > 0.2)) sit()
        break
      case 'LieDown':
      case 'Sleep':
        wakeInterest = target && still < 0.25 ? wakeInterest + dt : 0
        if (wakeInterest > 0.42) {
          wakeInterest = 0
          reverse('Wake', 1.15, state === 'Sleep' ? 1 : phase)
          break
        }
        if (state === 'LieDown') {
          if (age >= duration) enter('Sleep', between(18, 34))
        } else {
          phase = (age / 7.2) % 1
          if (age >= duration) enter('Wake', 2.9)
        }
        break
      default:
        if (age >= duration) sit()
    }
  }
  function update(dt, focus = null, dragging = false) {
    // Bounded substeps keep braking distance consistent on slower devices.
    while (dt > 0) {
      const step = Math.min(dt, 1 / 60)
      tick(step, focus, dragging)
      dt -= step
    }
    const clip =
      state === 'Jump'
        ? surface === 'chair'
          ? 'JumpUp'
          : 'JumpDown'
        : state === 'Stand'
        ? 'SitDown'
        : state === 'Wake'
        ? 'LieDown'
        : state
    return {
      position,
      yaw,
      surface,
      clip,
      phase: state === 'Stand' || state === 'Wake' ? 1 - phase : phase,
      look,
      interest,
      speed
    }
  }
  return update
}
