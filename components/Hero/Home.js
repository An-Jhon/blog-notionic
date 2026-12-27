import { useEffect, useRef, useState } from 'react'
import { mountGravity } from '@/lib/gravity'
import { mountStudy } from '@/lib/motion-studies'
import { nextScene } from '@/lib/home-scenes.mjs'
import useSiteText from '@/lib/use-site-text'
import styles from './Home.module.css'

const Hero = () => {
  const t = useSiteText()
  const canvas = useRef(null)
  const [scene, setScene] = useState(null)

  useEffect(() => {
    // Defer the draw so Strict Mode's test mount never consumes a card.
    const frame = requestAnimationFrame(() => setScene(nextScene()))
    const restore = (event) => {
      if (event.persisted) setScene(nextScene())
    }
    window.addEventListener('pageshow', restore)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pageshow', restore)
    }
  }, [])

  useEffect(() => {
    if (!scene) return
    const change = () => {
      const next = nextScene()
      setScene(next === scene ? nextScene() : next)
    }
    return scene === 'gravity'
      ? mountGravity(canvas.current, change)
      : mountStudy(canvas.current, scene, change)
  }, [scene])

  return (
    <div className={styles.hero}>
      <canvas
        key={scene}
        ref={canvas}
        data-scene={scene}
        className={styles.gravity}
        role='img'
        aria-label={t.scene}
      />
    </div>
  )
}

export default Hero
