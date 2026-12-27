import { resizeSceneCanvas } from './scene-canvas.mjs'
import { sceneControls } from './scene-controls'
import { Matrix4 } from 'three/src/math/Matrix4.js'
import { sceneRotation } from './scene-rotation.mjs'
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
const orbitRate = 0.74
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

export function mountGravity(canvas, next) {
  const capacity = 35000
  let renderer = particleRenderer(canvas, capacity)
  let count = renderer.gpu ? capacity : 22000
  const maxCount = count
  let targetCount = count
  let seed = Math.floor(Math.random() * 4294967296)
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Pack immutable particle attributes and cache the nonlinear spread.
  const particles = new Float32Array(count * 8)
  for (let i = 0; i < particles.length; i += 8) {
    const h = rand() * tau,
      n = rand() + rand() + rand() - 1.5,
      r = rand(),
      phi = rand() * tau
    particles[i] = h
    particles[i + 1] = n
    particles[i + 2] = r
    particles[i + 3] = phi
    particles[i + 4] = cos(phi)
    particles[i + 5] = sin(phi)
    particles[i + 6] = 0.0026 + 0.0056 * r * r
    particles[i + 7] = 0.028 + 0.14 * r ** 5
  }
  const orbits = createOrbits()
  renderer.colors(depthPalette(canvas))
  const projected = new Float32Array(maxCount * 4)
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
  const offset = new Float32Array(maxCount * 2)
  let pointer = null,
    swirl = 0
  let settling = false
  const camera = sceneRotation()
  const rotation = new Matrix4()
  const rotationX = new Matrix4()
  const rotationY = new Matrix4()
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
    rotation.makeRotationFromQuaternion(camera.view)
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
      const p = i * 8,
        h = particles[p],
        n = particles[p + 1],
        r = particles[p + 2],
        phi = particles[p + 3],
        rx = particles[p + 4],
        ry = particles[p + 5],
        size = particles[p + 6]
      const { phase, normal, u, v, length, breadth, shiftU, shiftV } =
        frames[i % 3]
      const a = h + phase * (0.82 + 0.07 * n + 0.045 * r) + n * 0.27
      // The outer 7% periodically leave and rejoin the cloud.
      const driftOut =
        r > 0.93 ? 0.24 * (0.5 + 0.5 * sin(phi + phase * 3.4)) ** 2 : 0
      const breath =
        1 + 0.31 * sin(3 * a + phase * 1.7) + 0.13 * cos(5 * a - phase)
      const fuzz = (particles[p + 7] + driftOut) * breath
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
        const r = particles[8 * i + 2]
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
  let elapsed = Math.random() * 24,
    last = 0,
    frame = 0
  // Start the bodies and the ring deformation at the same point in time.
  orbits.advance(elapsed * orbitRate)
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
    if (!resizeSceneCanvas(canvas) && centerY) return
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
      orbits.advance(delta * orbitRate)
    }
    camera.advance(dt)
    zoom += (targetZoom - zoom) * (1 - exp(-dt * 14))
    if (reduced.matches || Math.abs(targetZoom - zoom) < 0.0001)
      zoom = targetZoom
    draw(dt)
    if (zoom !== targetZoom || !reduced.matches || settling || camera.moving)
      schedule()
  }

  const controller = new AbortController()
  const options = { signal: controller.signal }
  sceneControls(canvas, controller.signal, {
    next,
    rotate(dx, dy) {
      camera.drag(dx, dy)
      schedule()
    },
    zoomTo(value) {
      targetZoom = value
      schedule()
    },
    hover(point, movement) {
      if (pointer && point) swirl = min(0.2, movement * 0.005)
      pointer = point
      if (!point) settling = true
      schedule()
    },
    click(x, y) {
      camera.click(x, y)
      schedule()
    }
  })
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
    canvas.width = 0
    observer.disconnect()
    theme.disconnect()
    cancelAnimationFrame(frame)
  }
}
