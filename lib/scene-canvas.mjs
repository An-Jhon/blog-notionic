// Keep small HiDPI screens sharp without allocating a full 2x backing store
// for every large desktop canvas. Resizing the backing store clears it.
export function resizeSceneCanvas(
  canvas,
  pixelRatio = window.devicePixelRatio || 1
) {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const dpr = Math.min(
    pixelRatio,
    2,
    Math.sqrt(3200000 / Math.max(1, width * height))
  )
  const w = Math.max(1, Math.round(width * dpr))
  const h = Math.max(1, Math.round(height * dpr))
  if (canvas.width === w && canvas.height === h) return 0
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  return dpr
}
