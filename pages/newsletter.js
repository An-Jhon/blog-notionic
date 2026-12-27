import pMap from 'p-map'
import ArchiveJump from '@/components/ArchiveJump'
import Link from 'next/link'
import { useRouter } from 'next/router'
import useSiteText from '@/lib/use-site-text'
import Container from '@/components/Container'
import BlogPost from '@/components/BlogPost'
import NotionRenderer from '@/components/Post/NotionRenderer'
import { groupMonths } from '@/lib/group-months.mjs'
import NewsletterHero from '@/components/Hero/Newsletter'
import { getAllPosts, getPostBlocks } from '@/lib/notion'
import { getJournalNotes } from '@/lib/notion/getJournalNotes'
import { isJournalNote, journalOrder } from '@/lib/journal.mjs'
import BLOG from '@/blog.config'

// Standalone issues don't need the parent database schema or its view settings.
async function getIssueContent(id) {
  const map = await getPostBlocks(id)
  const hasDatabase = Object.values(map.block).some(({ value }) => {
    const block = value?.value ?? value
    return (
      block?.type === 'collection_view' ||
      (block?.type === 'collection_view_page' && block.parent_id === id)
    )
  })
  return hasDatabase ? map : { ...map, collection: {}, collection_view: {} }
}

export async function getStaticProps() {
  const posts = (await getAllPosts({ onlyNewsletter: true })).map((post) => ({
    ...post,
    format: post.format?.[0] || 'Essay'
  }))

  const heros = await getAllPosts({ onlyHidden: true })
  const hero = heros.find((t) => t.slug === 'newsletter')

  const intro = hero?.id
    ? getIssueContent(hero.id).catch((error) => {
        console.error(error)
        return null
      })
    : null

  const issues = pMap(
    posts.filter((post) => !isJournalNote(post)),
    async (post) => ({
      ...post,
      blockMap: await getIssueContent(post.id)
    }),
    { concurrency: 2 }
  )
  const [long, short, blockMap] = await Promise.all([
    issues,
    getJournalNotes(posts.filter(isJournalNote)),
    intro
  ])
  return {
    props: {
      posts: [...long, ...short].sort(journalOrder),
      blockMap
    },
    revalidate: 1
  }
}

const formats = ['Essay', 'Thought', 'Quote']

function Paragraph({ parts }) {
  return (
    <p>
      {parts.map(([text, marks], index) => {
        const href = marks.find(([type]) => type === 'a')?.[1]
        const value = marks.some(([type]) => type === 'b') ? (
          <strong>{text}</strong>
        ) : (
          text
        )
        return /^https?:\/\//.test(href) ? (
          <a key={index} href={href}>
            {value}
          </a>
        ) : (
          <span key={index}>{value}</span>
        )
      })}
    </p>
  )
}

const Newsletter = ({ posts, blockMap }) => {
  const router = useRouter()
  const { query } = router
  const t = useSiteText()
  const tag = typeof query.tag === 'string' ? query.tag : null
  const selected = formats.includes(query.format) ? query.format : ''
  const issues = posts.filter(
    (post) =>
      (!tag || post.tags?.includes(tag)) &&
      (!selected || post.format === selected)
  )
  const groups = groupMonths(issues, t.locale)
  const year = new Intl.DateTimeFormat(t.locale, {
    year: 'numeric',
    timeZone: BLOG.timezone
  })
  const years = new Map()
  for (const { entries } of groups) {
    const text = year.format(entries[0].date)
    if (!years.has(text))
      years.set(text, { text, id: `month-${entries[0].id}` })
  }
  const date = new Intl.DateTimeFormat(t.locale, {
    month: '2-digit',
    day: '2-digit',
    timeZone: BLOG.timezone
  })
  return (
    <Container title={t.newsletter} description={BLOG.description}>
      <NewsletterHero blockMap={blockMap} />
      {tag ? (
        <Link href='/newsletter' className='reading-back'>
          ← {t.backNewsletter} · {tag}
        </Link>
      ) : (
        <div
          className='archive-categories'
          role='group'
          aria-label={t.journalFormats}
        >
          {['', ...formats].map((format) => (
            <button
              key={format}
              type='button'
              aria-pressed={format === selected}
              onClick={() =>
                router.replace(
                  { pathname: '/newsletter', query: format ? { format } : {} },
                  undefined,
                  { shallow: true, scroll: false }
                )
              }
            >
              {format ? t[format] : t.allCategories}
            </button>
          ))}
          <ArchiveJump label={t.jumpYear} targets={[...years.values()]} />
        </div>
      )}
      {groups.map(({ month, entries }) => (
        <section
          key={month}
          id={`month-${entries[0].id}`}
          className='archive-month newsletter-month'
        >
          <h2>{month}</h2>
          {entries.map(({ blockMap: content, paragraphs, ...post }) => {
            const title = date.format(post.date).replace('/', ' / ')
            return (
              <BlogPost key={post.id} post={{ ...post, title }}>
                {paragraphs ? (
                  paragraphs.map((parts, i) => (
                    <Paragraph key={i} parts={parts} />
                  ))
                ) : (
                  <NotionRenderer blockMap={content} frontMatter={post} />
                )}
              </BlogPost>
            )
          })}
        </section>
      ))}
    </Container>
  )
}

export default Newsletter
