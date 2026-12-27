import { useState } from 'react'
import { useRouter } from 'next/router'
import BLOG from '@/blog.config'
import Section from '@/layouts/section'
import useSiteText from '@/lib/use-site-text'
import { getAllPosts, getPostBlocks } from '@/lib/notion'
import { loadPageCollections } from '@/lib/notion/loadPageCollections'

export async function getStaticProps() {
  const posts = await getAllPosts({})
  const pages = BLOG.interests
    .filter((slug) => BLOG.pagesShow[slug] !== false)
    .map((slug) => posts.find((p) => p.slug === slug && p.type?.[0] === 'Page'))
    .filter(Boolean)
  if (!pages.length) return { notFound: true, revalidate: 60 }

  const sections = await Promise.all(
    pages.map(async (post) => {
      const blockMap = await getPostBlocks(post.id)
      const galleries =
        post.slug === 'books' ? await loadPageCollections(blockMap, post) : null
      return { post, blockMap, galleries }
    })
  )
  return { props: { sections }, revalidate: 60 }
}

export default function Interests({ sections }) {
  const router = useRouter()
  const t = useSiteText()
  const current =
    sections.find(({ post }) => post.slug === router.query.tab) || sections[0]
  const [status, setStatus] = useState('')
  const books = current.post.slug === 'books'
  const galleries =
    books && status && current.galleries
      ? Object.fromEntries(
          Object.entries(current.galleries).map(([id, gallery]) => [
            id,
            {
              ...gallery,
              items: gallery.items.filter((item) => item.status === status)
            }
          ])
        )
      : current.galleries
  return (
    <Section {...current} galleries={galleries} title={t.interests}>
      <p className='interests-intro'>{t.interestsIntro}</p>
      <div className='archive-categories' role='group' aria-label={t.interests}>
        {sections.map(({ post }, index) => (
          <button
            key={post.id}
            type='button'
            aria-pressed={current.post.id === post.id}
            onClick={() =>
              router.replace(
                {
                  pathname: '/interests',
                  query: index ? { tab: post.slug } : {}
                },
                undefined,
                { shallow: true, scroll: false }
              )
            }
          >
            {t[post.slug] || post.title}
          </button>
        ))}
        {books && (
          <select
            className='archive-select'
            aria-label={t.bookStatus}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {['', 'reading', 'readed', 'unread'].map((key) => (
              <option key={key} value={key}>
                {key ? t[key] : t.allCategories}
              </option>
            ))}
          </select>
        )}
      </div>
    </Section>
  )
}
