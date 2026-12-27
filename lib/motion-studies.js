import {
  band,
  createField,
  resolution,
  pullHeight,
  span
} from './field-bend.mjs'
import { resizeSceneCanvas } from './scene-canvas.mjs'
import { createFlock } from './flock'
import { Matrix4 } from 'three/src/math/Matrix4.js'
import { sceneRotation } from './scene-rotation.mjs'
import { sceneControls } from './scene-controls'

const { sin, cos, exp, abs, random } = Math
const tau = Math.PI * 2
const jitter = () => random() + random() + random() - 1.5

// Keep strand spacing stable while sampling a new section on each mount.
function createStrands() {
  let seed = 107
  const sample = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const strands = Array.from({ length: 1370 }, () => ({
    offset: sample(),
    width: sample(),
    length: sample(),
    scatter: sample(),
    opacity: sample(),
    phase: sample() * tau
  }))
  // Group once. Match the original width × opacity so the fine strokes
  // keep their visual weight without allocating paths on every frame.
  const batches = new Map()
  strands.forEach((strand, i) => {
    const v = i / (strands.length - 1) - 0.5
    const width = 0.53 + 0.78 * strand.width ** 2
    const alpha = (0.2 + 0.7 * strand.opacity) * (1 - 0.65 * abs(v * 2))
    const weight = Math.round(width * 4) / 4
    const opacity = Math.max(1, Math.round((10 * alpha * width) / weight)) / 10
    const key = weight * 100 + opacity * 10
    if (!batches.has(key)) batches.set(key, { weight, opacity, strands: [] })
    batches.get(key).strands.push({
      v,
      speed: 0.08 + 0.06 * (strand.phase / tau),
      offset: (strand.offset - 0.5) * span + 0.29 * sin(strand.phase),
      length: 0.015 + 0.26 * strand.length ** 4
    })
  })
  return [...batches.values()]
}

export function mountStudy(canvas, scene, next) {
  const c = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const count = scene === 'space' ? 10000 : 0
  const dots = new Float32Array(count * 5)
  for (let j = 0; j < dots.length; j += 5) {
    dots[j] = random()
    dots[j + 1] = random()
    dots[j + 2] = jitter()
    dots[j + 3] = random()
    dots[j + 4] = random()
  }
  const isField = scene === 'field'
  const guides = isField ? createField() : null
  const batches = isField ? createStrands() : null
  const relief = 0.85 + random() * 0.3
  const direction = random() < 0.5 ? -1 : 1
  let t = random() * 24,
    zoom = 2,
    goal = 2,
    panX = isField ? (random() - 0.5) * 28 : 0,
    panY = 0,
    targetX = panX,
    targetY = 0
  let pointer = { x: 0, y: 0 },
    mx = 0,
    my = 0,
    influence = 0,
    hovering = 0,
    halfWidth,
    halfHeight,
    unit,
    dpr,
    ink,
    background
  let frame = 0,
    last = 0
  function line(alpha, width) {
    c.strokeStyle = ink
    c.globalAlpha = alpha
    c.lineWidth = (width * dpr) / unit
    c.stroke()
    c.globalAlpha = 1
  }
  const camera = scene === 'birds' ? sceneRotation() : null
  const rotation = camera && new Matrix4()
  let flock = camera && createFlock(c, canvas.clientWidth < 620)
  function field() {
    const narrow = canvas.width / dpr < 650
    const tilt = narrow ? -1.32 : -0.22
    const co = cos(tilt),
      si = sin(tilt)
    // Follow the flow axis so long drags keep the stream in view.
    const travel = narrow ? panX * 0.78 - panY : panX / co
    const offsetX = travel * co
    const offsetY = travel * si + (narrow ? 0 : panY)
    const shift =
      (canvas.height * 0.01 + (canvas.width / dpr < 820 ? 24 * dpr : 0)) / unit
    // Project the viewport onto the flow axis. Include neighbouring strips
    // before they enter the frame, even when zooming out or dragging.
    const view = -offsetX * co - (offsetY - shift) * si
    // Pad for round caps and antialiasing. Keep the wider guide window
    // independent of clipping so the shape at the edge does not change.
    const margin = 2 / unit
    const maxX = halfWidth + margin
    const maxY = halfHeight + margin
    const reach = maxX * abs(co) + maxY * abs(si)
    const left = view - reach
    const right = view + reach
    const low = band(-0.5, t)
    const range = band(0.5, t) - low
    const pointerU = (mx - offsetX) * co + (my - offsetY + shift) * si
    const pointerH = -(mx - offsetX) * si + (my - offsetY + shift) * co
    // Shared knots keep even the line segments between samples ordered.
    guides.update(left - 0.44, right + 0.44, travel, t)
    c.lineCap = 'round'
    for (const batch of batches) {
      c.beginPath()
      let visible = false
      for (const strand of batch.strands) {
        const lane = (band(strand.v, t) - low) / range
        const offset = strand.offset + t * strand.speed
        const length = strand.length
        const first = Math.ceil((left - length - offset) / span)
        const last = Math.floor((right + length - offset) / span)
        for (let copy = first; copy <= last; copy++) {
          const centre = offset + copy * span
          const from = Math.max(left, centre - length)
          const to = Math.min(right, centre + length)
          const base = Math.floor(from * resolution)
          let previous = 0,
            x0 = 0,
            y0 = 0,
            drawing = false
          for (let k = base; ; k++) {
            const u = k / resolution
            let h = guides.height(k, lane)
            if (influence) h = pullHeight(h, u - pointerU, pointerH, influence)
            if (k > base) {
              const slope = (h - previous) * resolution
              if (k === base + 1) {
                const start = h + slope * (from - u)
                x0 = from * co - start * si + offsetX
                y0 = from * si + start * co + offsetY - shift
              }
              const end = Math.min(u, to)
              const y = h + slope * (end - u)
              const x1 = end * co - y * si + offsetX
              const y1 = end * si + y * co + offsetY - shift
              // Reject only segments entirely beyond a common edge. A long
              // segment can cross the viewport with both endpoints outside.
              if (
                (x0 < -maxX && x1 < -maxX) ||
                (x0 > maxX && x1 > maxX) ||
                (y0 < -maxY && y1 < -maxY) ||
                (y0 > maxY && y1 > maxY)
              ) {
                drawing = false
              } else {
                if (!drawing) c.moveTo(x0, y0)
                c.lineTo(x1, y1)
                drawing = visible = true
              }
              x0 = x1
              y0 = y1
              if (u >= to) break
            }
            previous = h
          }
        }
      }
      if (visible) line(batch.opacity, batch.weight / dpr)
    }
  }
  function terrain() {
    // Anchor the contour levels in world space so even the bold lines
    // travel with the pointer. The sloped baseline also depends on world X.
    const step = (2 * Math.max(1.45, halfHeight * 1.9 + 0.45)) / 175
    const first = Math.floor(-(panY + 0.1 * panX) / (0.6 * step))
    const segments = Math.min(
      370,
      Math.max(140, Math.ceil((halfWidth * unit) / dpr / 2.5))
    )
    for (let i = first; i <= first + 175; i++) {
      const v = (i - 87.5) * step
      c.beginPath()
      for (let j = 0; j <= segments; j++) {
        let x = ((j / segments) * 2 - 1) * Math.max(2, halfWidth + 0.05),
          u = x - panX + 0.13 * t
        let hill =
          0.24 * sin(3 * u + v * 2 + t * 0.18) +
          0.14 * cos(5 * v - 2 * u) +
          0.08 * sin(6 * u - 3 * v + 0.9 * cos(4 * v)) +
          0.044 * cos(9 * u + 4.8 * v)
        let y =
          panY +
          v * 0.6 +
          relief * hill +
          0.095 * sin(1.65 * u + v * 4) -
          0.1 * (x - panX)
        y -= 0.03 * influence * exp(-36 * ((x - mx) ** 2 + (y - my) ** 2))
        c.lineTo(x, y)
      }
      c.lineTo(halfWidth + 2, halfHeight + 4)
      c.lineTo(-halfWidth - 2, halfHeight + 4)
      c.fillStyle = background
      c.fill()
      line(0.52 + 0.28 * sin(v * 1.9), i % 10 ? 0.78 : 1.55)
    }
  }
  function space() {
    c.fillStyle = ink
    // Keep the 1x star size through the default 2x view, then magnify.
    const starScale = 0.00115 / Math.min(zoom, 2)
    // Pan in world space before projection. All depths keep the same
    // vanishing point, including after the camera travels many screens.
    const offsetY = 0.22 * Math.tanh(panY / 0.22)
    // Only a nearby pointer can pull a star in from outside the viewport.
    const margin = 0.04 + 0.06 * influence
    for (let i = 0; i < count; i++) {
      const j = i * 5,
        a = dots[j],
        b = dots[j + 1],
        f = dots[j + 2],
        q = dots[j + 3],
        r = dots[j + 4],
        d = 1 - ((a + t * 0.036) % 1),
        u = b * tau + 0.38 * sin(d * 5 + t * 0.16) + direction * 0.12 * t
      let radius =
          0.16 + q * q * 0.97 + 0.08 * f + 0.12 * sin(3 * u + t * 0.23 + d * 5),
        k = 0.68 / (d + 0.075)
      const baseY =
        (radius * sin(u) + 0.1 * cos(d * 5 + t * 0.39)) * k + offsetY
      if (abs(baseY) > halfHeight + margin) continue
      // Move every star through the same unbounded camera space. Vary
      // the repeat distance so the whole sky never resets at once.
      const spacing = 1.35 + 0.75 * r
      const worldX = radius * cos(u) + 0.11 * sin(d * 6 + t * 0.43) + panX
      const reach = (halfWidth + margin + 0.11) / k
      const first = Math.ceil((-reach - worldX) / spacing)
      const last = Math.floor((reach - worldX) / spacing)
      for (let copy = first; copy <= last; copy++) {
        const lateral = worldX + copy * spacing
        // Concentrate distant stars near the vanishing point without
        // pinning any star to it. Horizontal motion stays monotonic.
        const focus = 0.58 * d * exp(-6 * lateral * lateral)
        let x = lateral * (1 - focus) * k
        if (abs(x) > halfWidth + margin) continue
        let y = baseY
        if (influence) {
          const dx = x - mx,
            dy = y - my
          const pull = influence * 0.4 * exp(-14 * (dx * dx + dy * dy))
          x -= dx * pull
          y -= dy * pull
        }
        let size = Math.max(
          (0.45 * dpr) / unit,
          starScale * (0.55 + r * r * 2.1) * k
        )
        c.globalAlpha =
          (0.12 + 0.81 * (1 - d) ** 1.65) * Math.min(1, d * 12, (1 - d) * 18)
        c.beginPath()
        c.arc(x, y, size, 0, tau)
        c.fill()
      }
    }
  }

  function draw(elapsed = 0) {
    const { width, height } = canvas
    // The studies were composed at the initial 2x framing of the homepage.
    unit = isField
      ? (Math.min(width * 0.46, height * 0.57) *
          (width / dpr < 650 ? 0.95 : 0.94) *
          zoom) /
        2
      : (Math.min(width * (width < height ? 0.55 : 0.46), height * 0.66) *
          zoom) /
        2
    mx = pointer.x / unit
    my = pointer.y / unit
    halfWidth = width / (2 * unit)
    halfHeight = height / (2 * unit)
    c.resetTransform()
    c.clearRect(0, 0, width, height)
    c.setTransform(unit, 0, 0, unit, width / 2, height / 2)
    c.globalAlpha = 1
    switch (scene) {
      case 'birds':
        flock.draw({
          elapsed,
          view: rotation.makeRotationFromQuaternion(camera.view).elements,
          dpr,
          zoom: zoom / 2,
          pointer,
          influence,
          ink
        })
        break
      case 'field':
        field()
        break
      case 'terrain':
        terrain()
        break
      case 'space':
        space()
        break
    }
  }
  function resize() {
    const ratio = resizeSceneCanvas(canvas)
    if (!ratio && dpr) return
    dpr = ratio || canvas.width / Math.max(1, canvas.clientWidth)
    draw()
  }
  function theme() {
    const style = getComputedStyle(canvas)
    ink = style.getPropertyValue('--gravity-peak').trim()
    background = style.getPropertyValue('--site-bg').trim()
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (document.hidden) return
    if (now - last < 15) {
      schedule()
      return
    }
    const seconds = (now - last) / 1000
    const dt = Math.min(0.06, seconds)
    last = now
    // The field is evaluated directly at t, so slow frames need no physics cap.
    if (!reduced.matches) t += isField ? seconds * 0.42 : dt * 0.26
    const ease = reduced.matches ? 1 : 1 - exp(-dt * 14)
    camera?.advance(reduced.matches ? Infinity : dt)
    zoom += (goal - zoom) * ease
    panX += (targetX - panX) * ease
    panY += (targetY - panY) * ease
    influence += (hovering - influence) * ease
    if (influence < 0.0001) influence = 0
    draw(reduced.matches ? 0 : dt)
    if (!reduced.matches || camera?.moving) schedule()
  }
  const controller = new AbortController()
  const { signal } = controller
  sceneControls(canvas, signal, {
    next,
    zoomTo(value) {
      goal = value
      schedule()
    },
    rotate(dx, dy) {
      if (camera) {
        flock.pan(dx, zoom / 2)
        camera.drag(0, dy)
      } else {
        targetX += dx * 2 * halfWidth
        targetY += dy * 2 * halfHeight
        if (scene === 'space') {
          panX = targetX
          targetY = Math.max(-0.44, Math.min(0.44, targetY))
        }
      }
      schedule()
    },
    click(x, y) {
      if (camera) {
        flock.pan(x, zoom / 2)
        camera.click(0, y)
      } else {
        targetX = (scene === 'space' || isField ? panX : 0) + x * 1.328
        targetY = y * 1.44
      }
      schedule()
    },
    hover(point) {
      hovering = point ? 1 : 0
      if (point) pointer = point
      schedule()
    }
  })
  const observer = new ResizeObserver(resize)
  const palette = new MutationObserver(() => {
    theme()
    draw()
  })
  palette.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  })
  observer.observe(canvas)
  function resume() {
    if (isField) last = performance.now()
    schedule()
  }
  document.addEventListener('visibilitychange', resume, { signal })
  reduced.addEventListener('change', resume, { signal })
  theme()
  resize()
  if (!reduced.matches) resume()
  return () => {
    controller.abort()
    observer.disconnect()
    palette.disconnect()
    flock = null
    canvas.width = 0
    cancelAnimationFrame(frame)
  }
}
