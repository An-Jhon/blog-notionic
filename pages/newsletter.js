import Link from 'next/link'
import { useRouter } from 'next/router'
import useSiteText from '@/lib/use-site-text'
import Container from '@/components/Container'
import BlogPost from '@/components/BlogPost'
import NotionRenderer from '@/components/Post/NotionRenderer'
import { groupMonths } from '@/lib/group-months.mjs'
import NewsletterHero from '@/components/Hero/Newsletter'
import { getAllPosts, getPostBlocks } from '@/lib/notion'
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
  const posts = await getAllPosts({ onlyNewsletter: true })

  const heros = await getAllPosts({ onlyHidden: true })
  const hero = heros.find((t) => t.slug === 'newsletter')

  const intro = hero?.id
    ? getIssueContent(hero.id).catch((error) => {
        console.error(error)
        return null
      })
    : null

  const issues = await Promise.all(
    posts.map(async (post) => ({
      ...post,
      blockMap: await getIssueContent(post.id)
    }))
  )
  return {
    props: {
      posts: issues,
      blockMap: await intro
    },
    revalidate: 1
  }
}

const Newsletter = ({ posts, blockMap }) => {
  const { query } = useRouter()
  const t = useSiteText()
  const tag = typeof query.tag === 'string' ? query.tag : null
  const issues = tag ? posts.filter((post) => post.tags?.includes(tag)) : posts
  return (
    <Container title={BLOG.newsletter} description={BLOG.description}>
      <NewsletterHero blockMap={blockMap} />
      {tag && (
        <Link href='/newsletter' className='reading-back'>
          ← {t.backNewsletter} · {tag}
        </Link>
      )}
      {groupMonths(issues, t.locale).map(({ month, entries }) => (
        <section key={month} className='archive-month newsletter-month'>
          <h2>{month}</h2>
          {entries.map(({ blockMap: content, ...post }) => (
            <BlogPost key={post.id} post={post}>
              <NotionRenderer blockMap={content} frontMatter={post} />
            </BlogPost>
          ))}
        </section>
      ))}
    </Container>
  )
}

export default Newsletter
