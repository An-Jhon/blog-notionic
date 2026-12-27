import { Matrix4 } from 'three/src/math/Matrix4.js'
import { Quaternion } from 'three/src/math/Quaternion.js'
import { Vector3 } from 'three/src/math/Vector3.js'
import { particleRenderer } from './particle-renderer'
import {
  arcShape,
  tidalField,
  createOrbits,
  ringFrames
} from './three-body.mjs'

const { sin, cos, PI, min, max, floor, exp } = Math,
  tau = 2 * PI,
  clamp = (n) => min(1, max(0, n))
const speed = 0.1
const levels = 49

// Precompute the three transitions once per theme, outside the animation loop.
function depthPalette(canvas) {
  const style = getComputedStyle(canvas)
  const stops = ['far', 'mid', 'near', 'peak'].map((name) =>
    style
      .getPropertyValue('--gravity-' + name)
      .trim()
      .slice(1)
      .match(/../g)
      .map((hex) => parseInt(hex, 16))
  )
  return Array.from({ length: levels }, (_, i) => {
    const position = (i / (levels - 1)) * 3
    const start = min(2, floor(position))
    const rgb = stops[start].map((value, channel) =>
      Math.round(
        value + (stops[start + 1][channel] - value) * (position - start)
      )
    )
    return rgb
  })
}

export function mountGravity(canvas) {
  const capacity = 35000
  let renderer = particleRenderer(canvas, capacity)
  let count = renderer.gpu ? capacity : 22000
  const maxCount = count
  let targetCount = count
  let seed = 4813
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const particles = Array.from({ length: capacity }, () => {
    const h = rand() * tau,
      n = rand() + rand() + rand() - 1.5,
      r = rand(),
      phi = rand() * tau
    return {
      h,
      n,
      r,
      phi,
      rx: cos(phi),
      ry: sin(phi),
      size: 0.0026 + 0.0056 * r * r
    }
  })
  const orbits = createOrbits()
  renderer.colors(depthPalette(canvas))
  const projected = new Float32Array(capacity * 4)
  // Smooth, unbounded parameter drift. Sample new random knots as time advances.
  const knot = (i, k) => {
    let n = Math.imul(i, 1597334677) ^ Math.imul(k, 3812015801)
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1
  }
  function drift(time, k) {
    const x = time * (0.22 + 0.034 * k),
      i = floor(x),
      u = x - i
    const a = knot(i, k),
      b = knot(i + 1, k)
    return a + (b - a) * u * u * (3 - 2 * u)
  }
  const offset = new Float32Array(particles.length * 2)
  let pointer = null,
    swirl = 0
  let settling = false
  const view = new Quaternion()
  const step = new Quaternion()
  const axis = new Vector3()
  const rotation = new Matrix4()
  const rotationX = new Matrix4()
  const rotationY = new Matrix4()
  let pendingX = 0,
    pendingY = 0,
    clickView = null

  function rotateView(dt) {
    const ease = 1 - exp(-dt * 14)
    if (clickView) {
      if (view.angleTo(clickView) < 0.0001) {
        view.copy(clickView)
        clickView = null
      } else view.slerp(clickView, ease)
      return
    }
    // Accumulate screen-space deltas, not absolute angles. Even a fast
    // drag larger than half a turn must keep moving in the same direction.
    const distance = Math.hypot(pendingX, pendingY)
    if (!distance) return
    const fraction = distance < 0.0001 ? 1 : ease
    axis.set(pendingY, pendingX, 0).normalize()
    step.setFromAxisAngle(axis, distance * fraction)
    view.premultiply(step).normalize()
    pendingX *= 1 - fraction
    pendingY *= 1 - fraction
  }

  function swarm(t, dt) {
    // Keep offsets separate from the evolving orbit, including during recovery.
    const pull = 1 - exp(-dt * 16)
    const release = 1 - exp(-dt * 6)
    const range = 0.34 / zoom
    const pointerX = pointer ? pointer.x / scale : 0
    const pointerY = pointer ? pointer.y / scale : 0
    const active = pointer || settling
    settling = false
    const spin = -0.88 + 0.46 * sin(0.847 * t) + 0.23 * drift(t, 2)
    const tilt = 0.51 + 0.51 * sin(t * 1.24) + 0.23 * drift(t, 3)
    rotation.makeRotationFromQuaternion(view)
    rotation.multiply(rotationX.makeRotationX(tilt))
    rotation.multiply(rotationY.makeRotationY(spin))
    const m = rotation.elements
    const frames = ringFrames(orbits.bodies, t)
    const samples = 64
    const tides = tidalField(frames, samples)
    swirl *= exp(-dt * 7)
    const twist = reduced.matches ? 0 : swirl
    // Each shear leaves its other two coordinates untouched, so the
    // full 3D warp is invertible even as the folds change amplitude.
    const foldX = 0.22 + 0.085 * sin(1.24 * t + orbits.bodies[0].y)
    const foldY = 0.22 + 0.075 * sin(1.51 * t + orbits.bodies[1].z)
    const foldZ = 0.26 + 0.09 * cos(1.08 * t + orbits.bodies[2].x)
    // Turn the long axis of the composition upright on portrait screens.
    const portrait = clamp((canvas.height / canvas.width - 1) * 2)
    const stretchX = 1.27 - 0.27 * portrait
    const stretchY = 1 + 0.27 * portrait
    const envelopeX = 1.94 - 0.62 * portrait
    const envelopeY = 1.32 + 0.62 * portrait
    let extent = 0
    for (let i = 0; i < count; i++) {
      const { h, n, r, phi, rx, ry, size } = particles[i]
      const { phase, normal, u, v, length, breadth, shiftU, shiftV } =
        frames[i % 3]
      const a = h + phase * (0.82 + 0.07 * n + 0.045 * r) + n * 0.27
      // The outer 7% periodically leave and rejoin the cloud.
      const driftOut =
        r > 0.93 ? 0.24 * (0.5 + 0.5 * sin(phi + phase * 3.4)) ** 2 : 0
      const breath =
        1 + 0.31 * sin(3 * a + phase * 1.7) + 0.13 * cos(5 * a - phase)
      const fuzz = (0.028 + 0.14 * r ** 5 + driftOut) * breath
      const radial = n * (0.08 * breath + fuzz * rx)
      const ca = cos(a),
        sa = sin(a)
      const du = ca + shiftU,
        dv = sa - shiftV
      // Vary each arc independently. Positive factors preserve the signs
      // of both coordinates and keep the shared-axis crossings in order.
      const shape = arcShape(du, dv, a, phase)
      const along = length * du * shape + radial * ca
      const across = breadth * dv * shape + radial * sa
      const depth = n * (0.105 * breath + fuzz * ry)
      const tide = tides[i % 3]
      const index = (a / tau - floor(a / tau)) * samples
      const j = floor(index) * 3
      const blend = index - floor(index)
      const strength = r * r
      const x =
        along * u[0] +
        across * v[0] +
        depth * normal[0] +
        strength * (tide[j] + blend * (tide[j + 3] - tide[j]))
      const y =
        along * u[1] +
        across * v[1] +
        depth * normal[1] +
        strength * (tide[j + 1] + blend * (tide[j + 4] - tide[j + 1]))
      const z =
        along * u[2] +
        across * v[2] +
        depth * normal[2] +
        strength * (tide[j + 2] + blend * (tide[j + 5] - tide[j + 2]))
      // Smooth space shears bend the linked curves without cutting them.
      const wx = x + foldX * sin(3.1 * y + 1.35 * z + t * 0.74)
      const wy = y + foldY * sin(2.8 * z - 1.6 * wx - t * 0.83)
      const wz = z + foldZ * sin(3.1 * wx + 1.4 * wy + t * 0.91)
      const X = wx * m[0] + wy * m[4] + wz * m[8]
      const Y = wx * m[1] + wy * m[5] + wz * m[9]
      const D = wx * m[2] + wy * m[6] + wz * m[10]
      const k = 1 / (1.1 - 0.3 * D)

      const px = X * k * stretchX
      const py = Y * k * stretchY
      projected[4 * i] = px
      projected[4 * i + 1] = py
      // Estimate the outer envelope without letting a single stray dot
      // control the framing or flattening individual arcs at the edges.
      const reach = max(Math.abs(px) / envelopeX, Math.abs(py) / envelopeY)
      const fourth = reach * reach * reach * reach
      const eighth = fourth * fourth
      extent += eighth * eighth
      projected[4 * i + 2] = max(
        0.38 / scale,
        size * k * (0.45 + 0.1 * clamp(D))
      )
      // D = 0 maps to midtone. Only the closest dots reach the last stop.
      const level = Math.round(clamp((D + 0.55) / 1.65) * (levels - 1))
      projected[4 * i + 3] = level
    }
    const fit = (1 + (240 * extent) / count) ** (-1 / 16)
    for (let i = 0; i < count; i++) {
      const cx = projected[4 * i] * fit
      const cy = projected[4 * i + 1] * fit
      if (active) {
        const r = particles[i].r
        const phase = frames[i % 3].phase
        const dx = pointer ? pointerX - cx : 0
        const dy = pointer ? pointerY - cy : 0
        const weight = pointer
          ? max(0, 1 - (dx * dx + dy * dy) / (range * range))
          : 0
        const strength = weight * weight * (0.37 + 0.14 * r + 0.06 * sin(phase))
        const tx = dx * strength - dy * weight * twist
        const ty = dy * strength + dx * weight * twist
        const ease = weight ? pull : release
        const j = 2 * i
        offset[j] += (tx - offset[j]) * ease
        offset[j + 1] += (ty - offset[j + 1]) * ease
        const delta = Math.abs(tx - offset[j]) + Math.abs(ty - offset[j + 1])
        if (delta > 0.0001) settling = true
        else if (!weight) offset[j] = offset[j + 1] = 0
      }
      projected[4 * i] = cx + offset[2 * i]
      projected[4 * i + 1] = cy + offset[2 * i + 1]
    }
    renderer.draw(projected, count, scale, centerY, dt > 0 && !reduced.matches)
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let elapsed = 0,
    last = 0,
    frame = 0
  let zoom = 2,
    targetZoom = zoom,
    baseScale = 1,
    scale = 1,
    centerY = 0
  function draw(dt = 0) {
    scale = baseScale * zoom
    swarm(elapsed, dt)
  }
  function resize() {
    const d = min(2, window.devicePixelRatio || 1)
    canvas.width = max(1, Math.round(canvas.clientWidth * d))
    canvas.height = max(1, Math.round(canvas.clientHeight * d))
    baseScale = min(
      canvas.height * 0.31,
      canvas.width *
        (0.242 + 0.11 * clamp((canvas.height / canvas.width - 1) * 2))
    )
    centerY = canvas.height / 2
    draw()
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick)
  }
  let slowFrames = 0
  function tick(now) {
    frame = 0
    if (document.hidden) return
    if (now - last < 15) {
      schedule()
      return
    }
    const dt = min(0.064, (now - last) * 0.001)
    if (!reduced.matches && last) {
      if (dt > 0.026) slowFrames = max(0, slowFrames) + 1
      else if (dt < 0.019) slowFrames = min(0, slowFrames) - 1
      else slowFrames = 0
      if (slowFrames >= 45 || slowFrames <= -180) {
        targetCount = min(
          maxCount,
          max(18000, targetCount + (slowFrames > 0 ? -2500 : 500))
        )
        slowFrames = 0
      }
      const previous = count
      count += max(-60, min(60, targetCount - count))
      if (count > previous) offset.fill(0, previous * 2, count * 2)
    }
    last = now
    if (!reduced.matches) {
      const delta = dt * 0.3 * speed
      elapsed += delta
      orbits.advance(delta * 0.74)
    }
    rotateView(dt)
    zoom += (targetZoom - zoom) * (1 - exp(-dt * 14))
    if (reduced.matches || Math.abs(targetZoom - zoom) < 0.0001)
      zoom = targetZoom
    draw(dt)
    if (
      zoom !== targetZoom ||
      !reduced.matches ||
      settling ||
      clickView ||
      pendingX ||
      pendingY
    )
      schedule()
  }

  const controller = new AbortController()
  const options = { signal: controller.signal }
  let drag = null
  const fingers = new Map()
  let pinch = 0
  function distance() {
    const [a, b] = fingers.values()
    return max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  function clearPointer() {
    pointer = null
    settling = true
    schedule()
  }
  function start(e) {
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      canvas.setPointerCapture(e.pointerId)
      if (fingers.size > 1) {
        pinch = distance()
        drag = null
        clearPointer()
        return
      }
    }
    if (drag || !e.isPrimary || e.button !== 0 || e.ctrlKey) return
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false
    }
    canvas.setPointerCapture(e.pointerId)
    clearPointer()
  }
  function motion(e) {
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (fingers.size > 1) {
        const next = distance()
        targetZoom = clampZoom((targetZoom * next) / pinch)
        pinch = next
        schedule()
        return
      }
    }
    if (!e.isPrimary || (drag && e.pointerId !== drag.id)) return
    const rect = canvas.getBoundingClientRect()
    if (drag) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < 4) return
      drag.moved = true
      clickView = null
      drag.x = e.clientX
      drag.y = e.clientY
      pendingX += (dx / rect.width) * tau
      pendingY -= (dy / rect.height) * tau
    } else {
      if (e.pointerType === 'touch') return
      if (pointer)
        swirl = min(0.2, Math.hypot(e.movementX, e.movementY) * 0.005)
      // Keep the pointer in canvas pixels while the zoom eases.
      pointer = {
        x: ((e.clientX - rect.left) / rect.width - 0.5) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height - centerY
      }
    }
    schedule()
  }
  function finish(e) {
    fingers.delete(e.pointerId)
    if (drag?.id !== e.pointerId) return
    if (!drag.moved && e.type === 'pointerup') {
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left) / rect.width - 0.5
      const y = (e.clientY - rect.top) / rect.height - 0.5
      pendingX = pendingY = 0
      clickView = new Quaternion().setFromAxisAngle(axis.set(1, 0, 0), y * 1.44)
      clickView.multiply(step.setFromAxisAngle(axis.set(0, 1, 0), x * 1.328))
      schedule()
    }
    drag = null
    if (e.type !== 'pointerup' || e.pointerType === 'touch') clearPointer()
  }
  const clampZoom = (value) => max(1, min(3, value))
  function wheel(e) {
    if (e.ctrlKey || e.metaKey || !e.deltaY) return
    e.preventDefault()
    const unit =
      e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
    targetZoom = clampZoom(targetZoom * exp(-e.deltaY * unit * 0.0015))
    schedule()
  }
  canvas.addEventListener('wheel', wheel, { ...options, passive: false })
  canvas.addEventListener('pointerdown', start, options)
  canvas.addEventListener('pointermove', motion, options)
  canvas.addEventListener('pointerup', finish, options)
  canvas.addEventListener('pointercancel', finish, options)
  canvas.addEventListener('lostpointercapture', finish, options)
  canvas.addEventListener('pointerleave', clearPointer, options)
  window.addEventListener(
    'blur',
    () => {
      drag = null
      fingers.clear()
      clearPointer()
    },
    options
  )
  document.addEventListener('visibilitychange', schedule, options)
  reduced.addEventListener('change', schedule, options)
  canvas.addEventListener(
    'webglcontextlost',
    (e) => e.preventDefault(),
    options
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      renderer = particleRenderer(canvas, capacity)
      renderer.colors(depthPalette(canvas))
      draw()
    },
    options
  )
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const theme = new MutationObserver(() => {
    renderer.colors(depthPalette(canvas))
    draw()
  })
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  })
  resize()
  schedule()
  return () => {
    controller.abort()
    renderer.dispose()
    observer.disconnect()
    theme.disconnect()
    cancelAnimationFrame(frame)
  }
}
