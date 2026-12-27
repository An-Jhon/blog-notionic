import { getAllPosts, getAllTagsFromPosts } from '@/lib/notion'
import SearchLayout from '@/layouts/search'

export default function Tag({ posts, currentTag }) {
  return <SearchLayout key={currentTag} posts={posts} currentTag={currentTag} />
}

export async function getStaticProps({ params }) {
  const currentTag = params.tag
  const posts = await getAllPosts({ onlyPost: true })
  const filteredPosts = posts.filter(
    (post) => post && post.tags && post.tags.includes(currentTag)
  )
  return {
    props: {
      posts: filteredPosts,
      currentTag
    },
    revalidate: 1
  }
}

export async function getStaticPaths() {
  const posts = await getAllPosts({ onlyPost: true })
  const tags = getAllTagsFromPosts(posts)
  // Case variants such as Docker/docker collide on case-insensitive disks.
  // Keep both URLs available through on-demand rendering.
  const paths = new Map()
  for (const tag of Object.keys(tags)) {
    const key = process.platform === 'linux' ? tag : tag.toLowerCase()
    paths.set(key, paths.has(key) ? null : { params: { tag } })
  }
  return {
    paths: [...paths.values()].filter(Boolean),
    fallback: 'blocking'
  }
}
