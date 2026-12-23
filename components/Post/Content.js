import { useRef } from 'react'
import ReadingProgress from './ReadingProgress'
import BLOG from '@/blog.config'
import Link from 'next/link'
import FormattedDate from '@/components/Common/FormattedDate'
import TagItem from '@/components/Common/TagItem'
import NotionRenderer from '@/components/Post/NotionRenderer'
import useSiteText from '@/lib/use-site-text'

export default function Content(props) {
  const { frontMatter, blockMap, pageTitle } = props
  const t = useSiteText()
  const article = useRef(null)
  const isNewsletter = frontMatter.type?.[0] === 'Newsletter'
  const archive = isNewsletter ? '/newsletter' : '/search'
  return (
    <article ref={article} className='reading-article'>
      <ReadingProgress article={article} />
      <header className='reading-header'>
        <Link
          href={pageTitle ? `${BLOG.path}/${frontMatter.slug}` : archive}
          className='reading-back'
        >
          <svg
            viewBox='0 0 16 16'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.2'
            aria-hidden='true'
          >
            <path d='m6 3-5 5 5 5M1 8h14' />
          </svg>
          {pageTitle
            ? frontMatter.title
            : isNewsletter
            ? t.backNewsletter
            : t.back}
        </Link>
        <h1>{pageTitle || frontMatter.title}</h1>
        {frontMatter.summary ? (
          <p className='reading-summary'>{frontMatter.summary}</p>
        ) : null}
        {frontMatter.type?.[0] !== 'Page' ? (
          <div className='reading-meta'>
            <FormattedDate date={frontMatter.date} />
            <div className='writing-tags'>
              {frontMatter.tags?.map((tag) => (
                <TagItem key={tag} tag={tag} isNewsletter={isNewsletter} />
              ))}
            </div>
          </div>
        ) : null}
      </header>
      <div className='reading-body'>
        <NotionRenderer
          blockMap={blockMap}
          previewImages={BLOG.previewImagesEnabled}
          {...props}
        />
      </div>
    </article>
  )
}
