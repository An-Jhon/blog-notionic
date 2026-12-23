import SEO from '@/components/Common/SEO'
import BLOG from '@/blog.config'
import PropTypes from 'prop-types'

const Container = ({ children, fullWidth, ...customMeta }) => {
  const meta = {
    title: BLOG.title,
    type: 'website',
    ...customMeta
  }
  return (
    <>
      <SEO meta={meta} />
      <main
        className={`m-auto flex-grow w-full transition-all ${
          fullWidth
            ? 'px-5 md:px-10 lg:px-16'
            : customMeta.type === 'article'
            ? 'max-w-[1688px] px-5 md:px-6'
            : 'max-w-6xl px-5 md:px-6'
        }`}
        suppressHydrationWarning={true}
      >
        {children}
      </main>
    </>
  )
}

Container.propTypes = {
  children: PropTypes.node
}

export default Container
