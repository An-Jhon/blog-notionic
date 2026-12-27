import Link from 'next/link'
import BLOG from '@/blog.config'
import FormattedDate from '@/components/Common/FormattedDate'
import TagItem from '@/components/Common/TagItem'

export default function BlogPost({ post, children }) {
  const compact = post.format === 'Quote' || post.format === 'Thought'
  const tags = post.tags
    ?.slice(0, 3)
    .map((tag) => (
      <TagItem
        key={tag}
        tag={tag}
        isNewsletter={post.type?.[0] === 'Newsletter'}
      />
    ))
  const title = <h3>{post.title}</h3>
  const summary = post.summary && <p>{post.summary}</p>
  return (
    <article
      className={
        children && compact ? 'writing-row journal-note' : 'writing-row'
      }
    >
      <div className='writing-entry'>
        {children ? (
          <>
            <div className='issue-heading'>
              <time dateTime={new Date(post.date).toISOString()}>
                {post.title}
              </time>
              {!compact && (summary || tags?.length > 0) && (
                <div className='writing-tags'>
                  {summary}
                  {tags}
                </div>
              )}
            </div>
            <div className='reading-body'>{children}</div>
          </>
        ) : (
          <>
            <Link
              href={`${BLOG.path}/${post.slug}`}
              className='writing-entry-link'
            >
              {title}
              {summary}
            </Link>
            <div className='writing-tags'>
              <FormattedDate date={post.date} />
              {tags}
            </div>
          </>
        )}
      </div>
    </article>
  )
}
