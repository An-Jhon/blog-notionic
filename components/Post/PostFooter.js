import Link from 'next/link'
import BLOG from '@/blog.config'
import useSiteText from '@/lib/use-site-text'

export default function PostFooter({ isNewsletter }) {
  const t = useSiteText()
  return (
    <div className='reading-end'>
      <Link href={isNewsletter ? '/newsletter' : '/search'}>
        {isNewsletter ? t.backNewsletter : t.back}
      </Link>
      <a href={`mailto:${BLOG.email}`}>{t.contact}</a>
    </div>
  )
}
