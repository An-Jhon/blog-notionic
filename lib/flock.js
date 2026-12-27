export function createFlock(ctx, narrow) {
  const { sin, cos, exp, min, max, sqrt, abs, floor } = Math
  const salt = Math.floor(Math.random() * 4294967296)
  const density = narrow ? 1600 : 2600
  let travel = (Math.random() - 0.5) * 32,
    time = Math.random() * 24,
    acc = 0
  const birds = new Map()
  const dt = 1 / 20
  const list = []
  // Grid links are indices, so off-screen birds cannot retain their neighbours.
  const heads = new Int32Array(128 * 32 * 32)
  const hash = (x, y, z) => ((x & 127) << 10) | ((y & 31) << 5) | (z & 31)
  let cursor = 0
  const snapshot = []
  function spawn(i) {
    let seed = Math.imul(i ^ salt, 0x9e3779b1)
    seed ^= seed >>> 16
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const spread = 0.55 + rand() ** 3
    return {
      p: i / density + 0.13 * (rand() - 0.5),
      a: (rand() + rand() + rand() - 1.5) * spread,
      b: (rand() + rand() + rand() - 1.5) * spread,
      phase: rand() * 6.28,
      rate: 10 + rand() * 8,
      size: 0.63 + 0.72 * rand(),
      x: 0,
      y: 0,
      z: 0,
      u: 0,
      v: 0,
      w: 0,
      bank: 0,
      next: -1,
      ax: 0,
      ay: 0,
      az: 0,
      tx: 0,
      ty: 0,
      tz: 0
    }
  }
  // Each moving local turn acts on the full depth of the flock.
  function guide(b, t) {
    const s = b.p + 0.22 * t,
      a = b.a,
      d = b.b
    const bend = 1.41 * s + 0.75 * sin(2.6 * s + 0.37 * t) + 0.38 * t
    const roll =
      1.9 * sin(1.78 * s - 0.63 * t) +
      0.66 * cos(3.27 * s + 0.36 * t) +
      1.36 * a
    const lift = 0.34 * a + 0.1 * sin(3.2 * d + 2.3 * s - 0.61 * t)
    const depth = 0.32 * d + 0.16 * sin(bend + 2.7 * a)
    const turn = 2.24 * sin(bend) + 1.34 * d - 0.41 * t
    b.tx = s + 0.38 * cos(turn) + 0.14 * sin(3.1 * s - 0.72 * t) * a
    b.ty =
      0.28 * sin(bend) + 0.22 * sin(turn) + lift * cos(roll) - depth * sin(roll)
    b.tz =
      0.27 * cos(1.56 * s + 0.37 * t) + depth * cos(roll) + lift * sin(roll)
  }
  function limitSpeed(b) {
    // Compress only the upper speed range, preserving the steering direction.
    const speed = Math.hypot(b.u, b.v, b.w)
    if (speed > 0.6) {
      const ratio = (0.6 + 0.24 * Math.tanh((speed - 0.6) / 0.24)) / speed
      b.u *= ratio
      b.v *= ratio
      b.w *= ratio
    }
  }

  function startInFlight(b) {
    // Sample the recent path to estimate velocity without simulating warm-up frames.
    // Its midpoint also gives the bird a natural lag behind its steering target.
    const interval = 0.6
    guide(b, time - interval)
    const x = b.tx,
      y = b.ty,
      z = b.tz
    guide(b, time)
    b.x = (x + b.tx) / 2
    b.y = (y + b.ty) / 2
    b.z = (z + b.tz) / 2
    b.u = (b.tx - x) / interval
    b.v = (b.ty - y) / interval
    b.w = (b.tz - z) / interval
    limitSpeed(b)
    b.bank = Math.tanh(b.v)
  }

  // Positions stay fixed during interpolation. Spread neighbour searches
  // over that interval instead of blocking one frame every half second.
  function beginStep() {
    heads.fill(-1)
    snapshot.length = list.length
    cursor = 0
    for (let i = 0; i < list.length; i++) {
      const b = list[i]
      snapshot[i] = b
      const key = hash(floor(b.x * 13), floor(b.y * 13), floor(b.z * 13))
      b.next = heads[key]
      heads[key] = i
    }
  }
  function steer(end) {
    for (; cursor < end; cursor++) {
      const b = snapshot[cursor]
      guide(b, time + dt)
      let n = 0,
        fx = 0,
        fy = 0,
        fz = 0,
        sx = 0,
        sy = 0,
        sz = 0
      const x = floor(b.x * 13),
        y = floor(b.y * 13),
        z = floor(b.z * 13)
      for (let i = x - 1; i <= x + 1; i++)
        for (let j = y - 1; j <= y + 1; j++)
          for (let k = z - 1; k <= z + 1; k++) {
            for (
              let id = heads[hash(i, j, k)];
              id >= 0;
              id = snapshot[id].next
            ) {
              const q = snapshot[id]
              if (q === b) continue
              const dx = q.x - b.x,
                dy = q.y - b.y,
                dz = q.z - b.z,
                r = dx * dx + dy * dy + dz * dz
              if (r > 0.0058) continue
              const repel = max(0, 0.031 / sqrt(r + 1e-8) - 1)
              sx -= dx * repel
              sy -= dy * repel
              sz -= dz * repel
              fx += 2.8 * dx + 3.4 * (q.u - b.u)
              fy += 2.8 * dy + 3.4 * (q.v - b.v)
              fz += 2.8 * dz + 3.4 * (q.w - b.w)
              n++
            }
          }
      const inv = 1 / max(1, n)
      // Ease drag at cruising speed, then restore it as the flock gathers speed.
      const speedSquared = b.u * b.u + b.v * b.v + b.w * b.w
      const drag = 3 - 1.2 / (1 + 6 * speedSquared)
      b.ax = fx * inv + sx * 12 + 8 * (b.tx - b.x) - drag * b.u
      b.ay = fy * inv + sy * 12 + 8 * (b.ty - b.y) - drag * b.v
      b.az = fz * inv + sz * 12 + 8 * (b.tz - b.z) - drag * b.w
    }
  }
  function integrate() {
    for (const b of snapshot) {
      const f = dt * min(1, 1.2 / Math.hypot(b.ax, b.ay, b.az))
      b.u += b.ax * f
      b.v += b.ay * f
      b.w += b.az * f
      limitSpeed(b)
      b.x += b.u * dt
      b.y += b.v * dt
      b.z += b.w * dt
      b.bank += (Math.tanh(b.ay * 2 + b.v) - b.bank) * dt * 4
    }
  }
  return {
    pan(dx, zoom) {
      const { width, height } = ctx.canvas
      travel += (dx * width) / (min(width * 0.43, height * 0.445) * zoom)
    },
    draw({ zoom, dpr, view, ink, pointer, influence, elapsed }) {
      const w = ctx.canvas.width / dpr,
        h = ctx.canvas.height / dpr
      const scale = min(w * 0.43, h * 0.445) * zoom
      const base = max(0.86, min(2.3, scale / zoom / 158)) * sqrt(zoom) * 1.5
      acc += elapsed * 0.1
      // Keep a margin beyond the viewport for turns and horizontal dragging.
      // Move the whole stream forward without speeding up the local turns.
      const drift = 0.045 * (time + acc)
      const center = -travel - drift - 0.22 * time,
        reach = w / (2 * scale) + 1.22
      const first = floor((center - reach) * density),
        last = floor((center + reach) * density)
      for (const id of birds.keys())
        if (id < first - 300 || id > last + 300) birds.delete(id)
      list.length = 0
      for (let i = first; i <= last; i++) {
        let b = birds.get(i)
        if (!b) {
          b = spawn(i)
          startInFlight(b)
          birds.set(i, b)
        }
        list.push(b)
      }
      if (!snapshot.length && elapsed) beginStep()
      while (acc >= dt) {
        steer(snapshot.length)
        integrate()
        time += dt
        acc -= dt
        beginStep()
      }
      steer(Math.ceil((snapshot.length * acc) / dt))
      ctx.setTransform(dpr, 0, 0, dpr, (w * dpr) / 2, (h * dpr) / 2)
      ctx.fillStyle = ink
      // Interpolate the last step instead of extrapolating through a turn.
      const offset = acc - dt
      for (const b of list) {
        let X = (b.x + offset * b.u + travel + drift) * scale
        if (abs(X) > w / 2 + 15) continue
        const y = b.y + offset * b.v,
          z = b.z + offset * b.w
        const depth = view[6] * y + view[10] * z
        let Y = (view[5] * y + view[9] * z) * scale
        const dx = X - pointer.x / dpr,
          dy = Y - pointer.y / dpr
        const push =
          0.15 * influence * exp(-(dx * dx + dy * dy) / (0.046 * scale * scale))
        X += push * dx
        Y += push * dy
        const r = (base * b.size) / (1 - 0.29 * depth)
        const angle =
          0.55 * b.bank +
          0.55 * (view[5] * b.v + view[9] * b.w) +
          0.14 * sin(b.phase + time)
        const co = cos(angle) * r,
          si = sin(angle) * r
        const flap = 0.77 * sin(b.phase + (time + acc) * b.rate)
        const span = 1 - 0.22 * flap * flap
        ctx.globalAlpha = max(
          0.16,
          min(0.88, 0.5 + 0.49 * depth + 0.13 * (b.size - 1))
        )
        ctx.beginPath()
        ctx.moveTo(X - co * span - si * flap, Y - si * span + co * flap)
        ctx.quadraticCurveTo(
          X - 0.45 * co + 0.4 * si,
          Y - 0.45 * si - 0.4 * co,
          X + 0.12 * si,
          Y - 0.12 * co
        )
        ctx.quadraticCurveTo(
          X + 0.45 * co + 0.4 * si,
          Y + 0.45 * si - 0.4 * co,
          X + co * span - si * flap,
          Y + si * span + co * flap
        )
        ctx.lineTo(X + 0.18 * co - 0.15 * si, Y + 0.18 * si + 0.15 * co)
        ctx.lineTo(X - 0.55 * si, Y + 0.55 * co)
        ctx.lineTo(X - 0.18 * co - 0.15 * si, Y - 0.18 * si + 0.15 * co)
        ctx.fill()
      }
    }
  }
}
