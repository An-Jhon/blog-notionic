import Link from 'next/link'
import useSiteText from '@/lib/use-site-text'

export default function Tags({ tags = {}, currentTag }) {
  const t = useSiteText()
  const entries = Object.entries(tags).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], t.locale)
  )
  const visible = entries.slice(0, 10)
  if (
    currentTag &&
    !visible.some(([tag]) => tag === currentTag) &&
    tags[currentTag]
  )
    visible.unshift([currentTag, tags[currentTag]])
  const visibleTags = new Set(visible.map(([tag]) => tag))
  const remaining = entries.filter(([tag]) => !visibleTags.has(tag))
  const link = ([tag, count]) => (
    <Link
      key={tag}
      href={`/tag/${encodeURIComponent(tag)}`}
      className={tag === currentTag ? 'topic-active' : ''}
      aria-current={tag === currentTag ? 'page' : undefined}
    >
      <span>{tag}</span>
      <span className='topic-count'>{count}</span>
    </Link>
  )
  return (
    <nav className='topic-list' aria-label={t.filters}>
      <Link
        href='/search'
        className={!currentTag ? 'topic-active' : ''}
        aria-current={!currentTag ? 'page' : undefined}
      >
        <span>{t.all}</span>
      </Link>
      {visible.map(link)}
      {remaining.length ? (
        <details className='topic-more'>
          <summary>
            {t.moreTopics} <span>{remaining.length}</span>
          </summary>
          <div>{remaining.map(link)}</div>
        </details>
      ) : null}
    </nav>
  )
}
