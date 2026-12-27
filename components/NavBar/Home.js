import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import BLOG from '@/blog.config'
import useSiteText from '@/lib/use-site-text'
import ThemeSwitcher from './ThemeSwitcher'
import LangSwitcher from './LangSwitcher'
import styles from '@/components/Hero/Home.module.css'

export const HomeHeader = ({ isNewsletter = false }) => {
  const t = useSiteText()
  const { pathname, query, locale } = useRouter()
  const sections = useRef(null)
  const links = [
    'search',
    'newsletter',
    'interests',
    'projects',
    'friends',
    'record',
    'about'
  ].filter((key) => BLOG.pagesShow[key] !== false)
  const section = pathname === '/[slug]' ? query.slug : pathname.slice(1)
  const active =
    isNewsletter || pathname === '/newsletter'
      ? 'newsletter'
      : BLOG.interests.includes(section)
      ? 'interests'
      : links.includes(section)
      ? section
      : ['/search', '/tag/[tag]', '/page/[page]', '/[slug]'].includes(pathname)
      ? 'search'
      : null

  useEffect(() => {
    const row = sections.current
    const selected = row.querySelector('[aria-current]')
    if (!selected) return
    const observer = new ResizeObserver(() => {
      if (row.scrollWidth > row.clientWidth) {
        row.scrollLeft =
          selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2
      }
    })
    observer.observe(row)
    return () => observer.disconnect()
  }, [active, locale])

  return (
    <header className={styles.header}>
      <Link
        href='/'
        aria-label={`${BLOG.author} ${t.home}`}
        className={styles.wordmark}
      >
        {BLOG.author}
      </Link>
      <nav className={styles.navigation} aria-label={t.navigation}>
        <div className={styles.sections} ref={sections}>
          {links.map((key) => (
            <Link
              key={key}
              href={`/${key}`}
              aria-current={active === key ? 'page' : undefined}
            >
              {key === 'search' ? t.articles : t[key]}
            </Link>
          ))}
        </div>
        <div className={styles.actions}>
          <LangSwitcher />
          <ThemeSwitcher />
          <a
            href={`mailto:${BLOG.email}`}
            aria-label={t.mail}
            className={styles.mail}
          >
            <svg
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='1.6'
              aria-hidden='true'
            >
              <rect x='2' y='4' width='20' height='16' rx='2' />
              <path d='m3 6 9 7 9-7' />
            </svg>
          </a>
        </div>
      </nav>
    </header>
  )
}
