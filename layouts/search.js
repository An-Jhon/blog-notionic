import ArchiveJump from '@/components/ArchiveJump'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import BlogPost from '@/components/BlogPost'
import Container from '@/components/Container'
import { englishCategories } from '@/lib/site-text.mjs'
import { getAllTagsFromPosts } from '@/lib/notion/getAllTagsFromPosts'
import { groupMonths } from '@/lib/group-months.mjs'
import useSiteText from '@/lib/use-site-text'

const PAGE_SIZE = 10

function groupPages(posts, locale) {
  // Keep the last month intact even when it takes the page past ten posts.
  const pages = [[]]
  let size = 0
  for (const group of groupMonths(posts, locale)) {
    if (size >= PAGE_SIZE) {
      pages.push([])
      size = 0
    }
    pages[pages.length - 1].push(group)
    size += group.entries.length
  }
  return pages
}

export default function SearchLayout({ posts = [], currentTag }) {
  const t = useSiteText()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [tagQuery, setTagQuery] = useState('')
  const showTags = !currentTag && router.query.view === 'tags'
  const tags = showTags
    ? Object.entries(getAllTagsFromPosts(posts))
        .sort((a, b) => b[1] - a[1])
        .filter(([tag]) =>
          tag.toLowerCase().includes(tagQuery.trim().toLowerCase())
        )
    : []
  const categories = [...new Set(posts.flatMap((post) => post.category || []))]
  const category = categories.includes(router.query.category)
    ? router.query.category
    : ''
  const normalized = query.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
  const filtered = posts.filter(
    (post) =>
      (!category || post.category?.includes(category)) &&
      `${post.title || ''} ${post.summary || ''} ${(post.tags || []).join(' ')}`
        .replace(/\s+/g, ' ')
        .toLocaleLowerCase()
        .includes(normalized)
  )
  const pages = groupPages(filtered, t.locale)
  const pageCount = pages.length
  const currentPage = Math.min(
    pageCount,
    Math.max(1, Number.parseInt(router.query.page, 10) || 1)
  )
  const updateResults = (page, selected = category) => {
    const params = { ...router.query, page, category: selected }
    delete params.view
    if (!selected) delete params.category
    if (page === 1) delete params.page
    return router.replace(
      { pathname: router.pathname, query: params },
      undefined,
      {
        shallow: true,
        scroll: false
      }
    )
  }
  const changePage = (next) => {
    updateResults(next)
    document
      .getElementById('writing-results')
      ?.scrollIntoView({ block: 'start', behavior: 'auto' })
  }
  return (
    <Container
      title={currentTag ? `${currentTag} | ${t.articles}` : t.articles}
    >
      <section className='archive-page'>
        <div className='archive-heading'>
          <div>
            <h1>{currentTag || t.articles}</h1>
            <p className='archive-count'>
              {showTags ? tags.length : filtered.length}{' '}
              {showTags ? t.tagCount : query ? t.results : t.count}
            </p>
          </div>
          <div className='archive-search'>
            <svg
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='1.4'
              aria-hidden='true'
            >
              <circle cx='10.5' cy='10.5' r='6.5' />
              <path d='m16 16 5 5' />
            </svg>
            <input
              type='search'
              value={showTags ? tagQuery : query}
              aria-label={showTags ? t.searchTags : t.search}
              placeholder={showTags ? t.searchTags : t.searchPlaceholder}
              onChange={(event) => {
                if (showTags) return setTagQuery(event.target.value)
                setQuery(event.target.value)
                if (router.query.page) updateResults(1)
              }}
            />
          </div>
        </div>
        <div
          className='archive-categories'
          role='group'
          aria-label={t.categories}
        >
          {currentTag && <Link href='/search'>{t.all} ↗</Link>}
          {['', ...categories].map((name) => (
            <button
              key={name}
              type='button'
              aria-pressed={!showTags && category === name}
              onClick={() => updateResults(1, name)}
            >
              {(router.locale === 'en' && englishCategories[name]) ||
                name ||
                t.allCategories}
            </button>
          ))}
          <Link
            className='archive-tags-link'
            href='/search?view=tags'
            scroll={false}
            aria-current={showTags ? 'page' : undefined}
          >
            <span aria-hidden='true'>#</span> {t.tags}
          </Link>
          {!showTags && (
            <ArchiveJump
              label={t.jumpMonth}
              targets={pages.flatMap((groups, index) =>
                groups.map(({ month, entries }) => ({
                  id: `month-${entries[0].id}`,
                  text: month,
                  page: index + 1
                }))
              )}
              onPage={(page) => page !== currentPage && updateResults(page)}
            />
          )}
        </div>
        {showTags ? (
          <nav className='archive-cloud' aria-label={t.tags}>
            {!tags.length && (
              <p className='archive-empty' role='status'>
                {t.emptyTags}
              </p>
            )}
            {tags.map(([tag, count]) => (
              <Link
                key={tag}
                prefetch={false}
                href={`/tag/${encodeURIComponent(tag)}`}
                style={{
                  '--weight': Math.min(1, Math.log2(count) / Math.log2(12))
                }}
              >
                {tag}
              </Link>
            ))}
          </nav>
        ) : (
          <div
            id='writing-results'
            className='writing-results'
            aria-label={t.articles}
          >
            {!filtered.length ? (
              <p className='archive-empty' role='status'>
                {t.empty}
              </p>
            ) : null}
            {pages[currentPage - 1].map(({ month, entries }) => (
              <section
                key={month}
                id={`month-${entries[0].id}`}
                className='archive-month'
              >
                <h2>{month}</h2>
                {entries.map((post) => (
                  <BlogPost key={post.id} post={post} />
                ))}
              </section>
            ))}
            {pageCount > 1 ? (
              <nav className='archive-pagination' aria-label={t.page}>
                <button
                  type='button'
                  disabled={currentPage === 1}
                  onClick={() => changePage(currentPage - 1)}
                >
                  {t.previous}
                </button>
                <span>
                  {currentPage} / {pageCount}
                </span>
                <button
                  type='button'
                  disabled={currentPage === pageCount}
                  onClick={() => changePage(currentPage + 1)}
                >
                  {t.next}
                </button>
              </nav>
            ) : null}
          </div>
        )}
      </section>
    </Container>
  )
}
