import { useEffect } from 'react'
import { SunIcon, MoonIcon } from '@heroicons/react/outline'
import { useTheme } from 'next-themes'
import useSiteText from '@/lib/use-site-text'

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  const t = useSiteText()
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    // Read the palette after next-themes applies the class to the document.
    const frame = requestAnimationFrame(() => {
      meta.content = getComputedStyle(document.documentElement)
        .getPropertyValue('--site-bg')
        .trim()
      document.head.appendChild(meta)
    })
    return () => {
      cancelAnimationFrame(frame)
      meta.remove()
    }
  }, [theme])
  return (
    <button
      type='button'
      aria-label={t.theme}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      className='site-control-button'
    >
      <MoonIcon className='h-5 w-5 dark:hidden' />
      <SunIcon className='hidden h-5 w-5 dark:block' />
    </button>
  )
}
