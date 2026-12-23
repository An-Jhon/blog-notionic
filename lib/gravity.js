const { sin, cos, PI, min, max, floor, exp } = Math,
  tau = 2 * PI,
  clamp = (n) => min(1, max(0, n))
const speed = 0.25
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
    return 'rgb(' + rgb.join(',') + ')'
  })
}

export function mountGravity(canvas) {
  const c = canvas.getContext('2d')
  if (!c) return
  let seed = 4813
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const particles = Array.from({ length: 35000 }, () => [
    rand() * tau,
    rand() + rand() + rand() - 1.5,
    rand(),
    rand() * tau
  ])
  let palette = depthPalette(canvas)
  // Reuse projected positions and linked lists of particle indices for each depth.
  const projected = new Float32Array(particles.length * 3)
  const heads = new Int32Array(levels)
  const next = new Int32Array(particles.length)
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
  let pointer = null
  let settling = false
  let yaw = 0,
    pitch = 0,
    targetYaw = 0,
    targetPitch = 0
  function swarm(t, p, q, scale, dt) {
    // Keep offsets separate from the evolving orbit, including during recovery.
    const pull = 1 - exp(-dt * 16)
    const release = 1 - exp(-dt * 6)
    const range = 0.34
    const active = pointer || settling
    settling = false
    const spin = 0.55 * cos(0.847 * t) + 0.25 * drift(t, 2) + p * 0.83,
      cs = cos(spin),
      sn = sin(spin)
    const tilt = 0.48 * sin(t * 1.924) + 0.27 * drift(t, 3) + q * 0.9,
      ct = cos(tilt),
      st = sin(tilt)
    const w = drift(t, 4),
      s = drift(t, 6),
      fold = drift(t, 8)

    heads.fill(-1)
    for (let i = 0; i < particles.length; i++) {
      const [h, n, r, phi] = particles[i],
        a = h + t * (0.82 + 0.07 * n + 0.045 * r) + n * 0.27,
        v =
          3 * a -
          t * 1.91 +
          0.38 * sin(t * 0.71 + a * 2) +
          w * 0.53 * cos(2 * a - phi * 0.15)
      const b = 0.27 + 0.115 * sin(t * 0.65 + a * 3) + 0.06 * n + 0.096 * fold
      const radius =
        0.63 +
        b * cos(v) +
        (0.16 + 0.073 * s) * sin(2 * a + t * 0.913) +
        0.115 * n
      const fuzz = 0.016 + 0.27 * r ** 7 + 0.064 * (1 + sin(a * 3 + t * 0.91))
      const x = radius * cos(2 * a) + fuzz * cos(phi) * n,
        y = radius * sin(2 * a) + fuzz * sin(phi) * n,
        z = 0.48 * sin(v) + (0.24 + 0.094 * s) * n + 0.08 * cos(phi + t * 0.356)
      const X = x * cs + z * sn,
        Z = z * cs - x * sn,
        Y = y * ct - Z * st,
        D = y * st + Z * ct
      const k = 1 / (1.1 - 0.3 * D),
        size = max(0.65 / scale, (0.0026 + 0.0056 * r * r) * k)

      const cx = X * k * 1.27
      const cy = Y * k
      if (active) {
        const dx = pointer ? pointer.x - cx : 0
        const dy = pointer ? pointer.y - cy : 0
        const weight = pointer
          ? max(0, 1 - (dx * dx + dy * dy) / (range * range))
          : 0
        const strength = weight * weight * (0.37 + 0.14 * r)
        const ease = weight ? pull : release
        const j = 2 * i
        offset[j] += (dx * strength - offset[j]) * ease
        offset[j + 1] += (dy * strength - offset[j + 1]) * ease
        const delta =
          Math.abs(dx * strength - offset[j]) +
          Math.abs(dy * strength - offset[j + 1])
        if (delta > 0.0001) settling = true
        else if (!weight) offset[j] = offset[j + 1] = 0
      }
      projected[3 * i] = cx + offset[2 * i]
      projected[3 * i + 1] = cy + offset[2 * i + 1]
      projected[3 * i + 2] = size / 2
      // D = 0 maps to midtone. Only the closest dots reach the last stop.
      const level = Math.round(clamp((D + 0.55) / 1.65) * (levels - 1))
      next[i] = heads[level]
      heads[level] = i
    }
    // Paint far to near so distant dots never obscure foreground highlights.
    for (let level = 0; level < levels; level++) {
      if (heads[level] === -1) continue
      c.fillStyle = palette[level]
      c.beginPath()
      let count = 0
      for (let i = heads[level]; i !== -1; i = next[i]) {
        const cx = projected[3 * i]
        const cy = projected[3 * i + 1]
        const radius = projected[3 * i + 2]
        c.moveTo(cx + radius, cy)
        c.arc(cx, cy, radius, 0, tau)
        if (++count % 256 === 0) {
          c.fill()
          c.beginPath()
        }
      }
      c.fill()
    }
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let elapsed = 3.83,
    last = 0,
    frame = 0
  let scale = 1
  function draw(dt = 0) {
    const { width, height } = canvas
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, width, height)
    c.setTransform(scale, 0, 0, scale, width * 0.535, height * 0.5)
    swarm(elapsed, yaw, pitch, scale, dt)
  }
  function resize() {
    const d = min(2, window.devicePixelRatio || 1)
    canvas.width = max(1, Math.round(canvas.clientWidth * d))
    canvas.height = max(1, Math.round(canvas.clientHeight * d))
    scale = min(canvas.height * 0.356, canvas.width * 0.256)
    draw()
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (document.hidden) return
    if (now - last < 28) {
      schedule()
      return
    }
    const dt = min(0.064, (now - last) * 0.001)
    last = now
    if (!reduced.matches) elapsed += dt * 0.3 * speed
    yaw += (targetYaw - yaw) * (1 - exp(-dt * 10))
    pitch += (targetPitch - pitch) * (1 - exp(-dt * 10))
    draw(dt)
    if (
      !reduced.matches ||
      settling ||
      Math.abs(yaw - targetYaw) + Math.abs(pitch - targetPitch) > 0.0001
    )
      schedule()
  }

  const controller = new AbortController()
  const options = { signal: controller.signal }
  let drag = null
  function clearPointer() {
    pointer = null
    settling = true
    schedule()
  }
  function start(e) {
    if (drag || !e.isPrimary || e.button !== 0 || e.ctrlKey) return
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: targetYaw,
      pitch: targetPitch,
      moved: false
    }
    canvas.setPointerCapture(e.pointerId)
    clearPointer()
  }
  function motion(e) {
    if (!e.isPrimary || (drag && e.pointerId !== drag.id)) return
    const rect = canvas.getBoundingClientRect()
    if (drag) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < 4) return
      drag.moved = true
      targetYaw = drag.yaw + ((dx / rect.width) * tau) / 0.83
      targetPitch = max(-1.5, min(1.5, drag.pitch - (dy / rect.height) * PI))
    } else {
      pointer = {
        x:
          (((e.clientX - rect.left) / rect.width - 0.535) * canvas.width) /
          scale,
        y:
          (((e.clientY - rect.top) / rect.height - 0.5) * canvas.height) / scale
      }
    }
    schedule()
  }
  function finish(e) {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved && e.type === 'pointerup') {
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left) / rect.width - 0.5
      const y = (e.clientY - rect.top) / rect.height - 0.5
      targetYaw = x * 1.6
      targetPitch = y * 1.6
      schedule()
    }
    drag = null
    if (e.type !== 'pointerup' || e.pointerType === 'touch') clearPointer()
  }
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
      clearPointer()
    },
    options
  )
  document.addEventListener('visibilitychange', schedule, options)
  reduced.addEventListener('change', schedule, options)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const theme = new MutationObserver(() => {
    palette = depthPalette(canvas)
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
    observer.disconnect()
    theme.disconnect()
    cancelAnimationFrame(frame)
  }
}
