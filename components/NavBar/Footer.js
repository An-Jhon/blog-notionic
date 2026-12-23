import Link from 'next/link'
import BLOG from '@/blog.config'
import useSiteText from '@/lib/use-site-text'

export default function Footer() {
  const t = useSiteText()
  const year = new Date().getFullYear()
  return (
    <footer className='writing-footer'>
      <p>
        ©{' '}
        {BLOG.since && Number(BLOG.since) !== year
          ? `${BLOG.since}–${year}`
          : year}{' '}
        {BLOG.author}
      </p>
      <nav aria-label={t.contact}>
        {BLOG.socialLink.github ? (
          <a href={BLOG.socialLink.github}>GitHub</a>
        ) : null}
        <a href={`mailto:${BLOG.email}`}>{t.email}</a>
        <Link href={`${BLOG.path || ''}/feed`}>RSS</Link>
      </nav>
    </footer>
  )
}
