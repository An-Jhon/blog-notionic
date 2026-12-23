import SEO from '@/components/Common/SEO'
import Hero from '@/components/Hero/Home'
import BLOG from '@/blog.config'

const Home = () => (
  <>
    <SEO
      meta={{
        title: BLOG.title,
        description: BLOG.description,
        type: 'website'
      }}
    />
    <main>
      <Hero />
    </main>
  </>
)

export default Home
