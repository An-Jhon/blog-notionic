import About from '@/components/Hero/About'
import Section from '@/layouts/section'
import { loadPageCollections } from '@/lib/notion/loadPageCollections'
import Layout from '@/layouts/layout'
import { getAllPosts, getPostBlocks } from '@/lib/notion'
import BLOG from '@/blog.config'
import { useRouter } from 'next/router'
import Loading from '@/components/Loading'
import NotFound from '@/components/NotFound'

const Post = ({ post, blockMap, galleries }) => {
  const router = useRouter()
  if (router.isFallback) {
    return <Loading />
  }
  if (!post) {
    return <NotFound statusCode={404} />
  }
  if (post.slug === 'about') return <About />
  if (post.type?.[0] === 'Page') {
    return <Section galleries={galleries} post={post} blockMap={blockMap} />
  }
  return (
    <Layout blockMap={blockMap} frontMatter={post} fullWidth={post.fullWidth} />
  )
}

export async function getStaticPaths() {
  const posts = await getAllPosts({ onlyNewsletter: false })
  return {
    paths: posts
      .filter((row) => ['friends', 'about'].includes(row.slug))
      .map((row) => `${BLOG.path}/${row.slug}`),
    fallback: 'blocking'
  }
}

export async function getStaticProps({
  params: { slug },
  locale,
  defaultLocale
}) {
  if (BLOG.interests.includes(slug)) {
    const prefix = locale && locale !== defaultLocale ? `/${locale}` : ''
    return {
      redirect: {
        destination: `${prefix}/interests?tab=${slug}`,
        permanent: false
      }
    }
  }
  if (slug === 'record') {
    const prefix = locale && locale !== defaultLocale ? `/${locale}` : ''
    return {
      redirect: { destination: `${prefix}/newsletter`, permanent: false }
    }
  }
  const posts = await getAllPosts({ onlyNewsletter: false })
  const post = posts.find((t) => t.slug === slug)

  if (!post) {
    return {
      props: {
        post: null,
        blockMap: null
      },
      revalidate: 1
    }
  }

  if (slug === 'about') return { props: { post }, revalidate: 60 }

  let blockMap
  try {
    blockMap = await getPostBlocks(post.id)
  } catch (err) {
    console.error(err)
    return {
      props: {
        post: null,
        blockMap: null
      }
    }
  }
  const galleries =
    slug === 'friends' ? await loadPageCollections(blockMap, post) : null
  return { props: { post, blockMap, galleries }, revalidate: 1 }
}

export default Post
