// A single tap adjusts the camera only after the double-tap window closes.
export function sceneControls(
  canvas,
  signal,
  { rotate, zoomTo, hover, click, next }
) {
  let tap = null
  function cancelTap() {
    clearTimeout(tap?.timer)
    tap = null
  }
  signal.addEventListener('abort', cancelTap, { once: true })
  const options = { signal }
  let targetZoom = 2
  function scaleBy(factor) {
    targetZoom = Math.max(1, Math.min(3, targetZoom * factor))
    zoomTo(targetZoom)
  }
  let drag = null
  const fingers = new Map()
  let pinch = 0
  function distance() {
    const [a, b] = fingers.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  function clearPointer() {
    hover(null)
  }
  function start(e) {
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      canvas.setPointerCapture(e.pointerId)
      if (fingers.size > 1) {
        cancelTap()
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
        scaleBy(next / pinch)
        pinch = next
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
      cancelTap()
      drag.x = e.clientX
      drag.y = e.clientY
      rotate(dx / rect.width, dy / rect.height)
    } else if (e.pointerType !== 'touch') {
      hover(
        {
          x: ((e.clientX - rect.left) / rect.width - 0.5) * canvas.width,
          y: ((e.clientY - rect.top) / rect.height - 0.5) * canvas.height
        },
        Math.hypot(e.movementX, e.movementY)
      )
    }
  }
  function finish(e) {
    fingers.delete(e.pointerId)
    if (drag?.id !== e.pointerId) return
    if (!drag.moved && e.type === 'pointerup') {
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left) / rect.width - 0.5
      const y = (e.clientY - rect.top) / rect.height - 0.5
      if (
        tap &&
        tap.type === e.pointerType &&
        Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <=
          (e.pointerType === 'touch' ? 30 : 10)
      ) {
        cancelTap()
        next()
      } else {
        cancelTap()
        tap = {
          x: e.clientX,
          y: e.clientY,
          type: e.pointerType,
          timer: setTimeout(() => {
            tap = null
            click(x, y)
          }, 320)
        }
      }
    }
    drag = null
    if (e.type !== 'pointerup' || e.pointerType === 'touch') clearPointer()
  }
  function wheel(e) {
    if (e.ctrlKey || e.metaKey || !e.deltaY) return
    e.preventDefault()
    const unit =
      e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
    cancelTap()
    scaleBy(Math.exp(-e.deltaY * unit * 0.0015))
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
      cancelTap()
      fingers.clear()
      clearPointer()
    },
    options
  )
}
