import { useEffect, useRef } from 'react'
import useSiteText from '@/lib/use-site-text'
import styles from './ReadingProgress.module.css'

const tickCount = 36

function readingRange(node) {
  return Math.max(
    0,
    node.getBoundingClientRect().bottom + window.scrollY - window.innerHeight
  )
}

export default function ReadingProgress({ article }) {
  const t = useSiteText()
  const rail = useRef(null)

  useEffect(() => {
    const node = article.current
    const meter = rail.current
    const layout = node.parentElement
    const header = node.querySelector('.reading-header')
    const aside = layout.querySelector('.reading-aside')
    const ticks = meter.querySelectorAll('i')
    let activeTick
    let frame
    function measure() {
      // Use the divider's document position even when restoring a scrolled page.
      const divider = header.getBoundingClientRect().bottom + window.scrollY - 1
      layout.style.setProperty('--divider-top', divider + 'px')
      meter.style.setProperty(
        '--article-left',
        node.getBoundingClientRect().left + 'px'
      )
      if (aside)
        aside.style.setProperty(
          '--toc-width',
          aside.getBoundingClientRect().width + 'px'
        )
      schedule()
    }
    function update() {
      frame = null
      const end = readingRange(node)
      const fraction =
        end <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / end))
      meter.style.setProperty('--progress', fraction * 100 + '%')
      const nearest = ticks[Math.round(fraction * (tickCount - 1))]
      if (nearest !== activeTick) {
        activeTick?.classList.remove(styles.active)
        nearest.classList.add(styles.active)
        activeTick = nearest
      }
      meter.setAttribute('aria-valuenow', Math.round(fraction * 100))
    }
    function schedule() {
      if (frame == null) frame = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    observer.observe(header)
    if (aside) observer.observe(aside)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', measure)
    measure()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', measure)
    }
  }, [article])

  function seek(fraction) {
    const end = readingRange(article.current)
    window.scrollTo({
      top: Math.round(end * Math.min(1, Math.max(0, fraction))),
      behavior: 'instant'
    })
  }

  function seekPointer(event) {
    const bounds = rail.current.getBoundingClientRect()
    seek((event.clientY - bounds.top) / bounds.height)
  }

  function onKeyDown(event) {
    const value = window.scrollY / (readingRange(article.current) || 1)
    const step = 1 / (tickCount - 1)
    const targets = {
      Home: 0,
      End: 1,
      ArrowUp: value - step,
      ArrowDown: value + step,
      ArrowLeft: value - step,
      ArrowRight: value + step,
      PageUp: value - 0.1,
      PageDown: value + 0.1
    }
    if (!Object.hasOwn(targets, event.key)) return
    event.preventDefault()
    seek(targets[event.key])
  }

  return (
    <div
      className={styles.rail}
      ref={rail}
      role='slider'
      tabIndex={0}
      aria-orientation='vertical'
      aria-valuenow={0}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        seekPointer(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          seekPointer(event)
      }}
      aria-label={t.progress}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {Array.from({ length: tickCount }, (_, i) => (
        <i key={i} style={{ top: (i / (tickCount - 1)) * 100 + '%' }} />
      ))}
      <span />
    </div>
  )
}
