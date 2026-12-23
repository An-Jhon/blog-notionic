import { useEffect, useRef } from 'react'
import { mountGravity } from '@/lib/gravity'
import useSiteText from '@/lib/use-site-text'
import styles from './Home.module.css'

const Hero = () => {
  const t = useSiteText()
  const canvas = useRef(null)
  useEffect(() => mountGravity(canvas.current), [])

  return (
    <div className={styles.hero}>
      <canvas
        ref={canvas}
        className={styles.gravity}
        role='img'
        aria-label={t.scene}
      />
    </div>
  )
}

export default Hero
