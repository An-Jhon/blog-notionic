import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import useSiteText from '@/lib/use-site-text'

// Use the highlighted text's layout so wrapped lines and tabs match the reader.
function drawMap(canvas, pre) {
  if (!canvas.clientWidth || !pre.scrollHeight) return
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(canvas.clientWidth * scale)
  canvas.height = Math.round(canvas.clientHeight * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const bounds = pre.getBoundingClientRect()
  const x = canvas.width / pre.scrollWidth
  const y = canvas.height / pre.scrollHeight
  const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (walker.nextNode()) {
    const text = walker.currentNode
    if (!text.data.trim()) continue
    range.selectNodeContents(text)
    ctx.fillStyle = getComputedStyle(text.parentElement).color
    for (const rect of range.getClientRects()) {
      if (!rect.width) continue
      ctx.fillRect(
        (rect.left - bounds.left + pre.scrollLeft) * x,
        (rect.top - bounds.top + pre.scrollTop) * y,
        Math.max(1, rect.width * x - 0.6),
        Math.max(1, rect.height * y * 0.68)
      )
    }
  }
}

export default function CodeMap({ viewport, content, wrapped }) {
  const t = useSiteText()
  const { resolvedTheme } = useTheme()
  const map = useRef(null)
  const lens = useRef(null)
  const offset = useRef(0)

  useEffect(() => {
    const pre = viewport.current
    const track = map.current
    const indicator = lens.current
    const canvas = track.querySelector('canvas')
    function sync() {
      const max = pre.scrollHeight - pre.clientHeight
      const progress = max > 0 ? pre.scrollTop / max : 0
      const height = track.clientHeight
      const size = Math.max(16, (height * pre.clientHeight) / pre.scrollHeight)
      indicator.style.height = size + 'px'
      indicator.style.transform = `translateY(${(height - size) * progress}px)`
      track.setAttribute('aria-valuenow', Math.round(progress * 100))
    }
    const resize = new ResizeObserver(() => {
      drawMap(canvas, pre)
      sync()
    })
    resize.observe(track)
    resize.observe(pre)
    resize.observe(pre.firstElementChild)
    pre.addEventListener('scroll', sync, { passive: true })
    return () => {
      resize.disconnect()
      pre.removeEventListener('scroll', sync)
    }
  }, [viewport, content, wrapped, resolvedTheme])

  function seek(event) {
    const track = event.currentTarget
    const top =
      event.clientY - track.getBoundingClientRect().top - offset.current
    const span = track.clientHeight - lens.current.offsetHeight
    const pre = viewport.current
    if (span > 0)
      pre.scrollTop = (top / span) * (pre.scrollHeight - pre.clientHeight)
  }

  function start(event) {
    if (event.button !== 0 || !event.isPrimary) return
    const rect = lens.current.getBoundingClientRect()
    offset.current =
      event.target === lens.current ? event.clientY - rect.top : rect.height / 2
    event.currentTarget.setPointerCapture(event.pointerId)
    seek(event)
  }

  function onKeyDown(event) {
    const pre = viewport.current
    const steps = {
      ArrowUp: -40,
      ArrowDown: 40,
      PageUp: -pre.clientHeight,
      PageDown: pre.clientHeight,
      Home: -pre.scrollHeight,
      End: pre.scrollHeight
    }
    if (!Object.hasOwn(steps, event.key)) return
    event.preventDefault()
    pre.scrollTop += steps[event.key]
  }

  return (
    <div
      className='code-map'
      ref={map}
      role='slider'
      tabIndex={0}
      aria-label={t.codeMap}
      aria-orientation='vertical'
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      onKeyDown={onKeyDown}
      onPointerDown={start}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) seek(event)
      }}
    >
      <canvas aria-hidden='true' />
      <div ref={lens} className='code-lens' />
    </div>
  )
}
