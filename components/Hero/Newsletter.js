import NotionRenderer from '@/components/Post/NotionRenderer'
import useSiteText from '@/lib/use-site-text'

const NewsletterHero = ({ blockMap }) => {
  const t = useSiteText()

  return (
    <div className='archive-page newsletter-intro mb-10'>
      <div className='archive-heading'>
        <h1>{t.newsletter}</h1>
      </div>
      {blockMap && (
        <NotionRenderer
          className='md:ml-0'
          blockMap={blockMap}
          frontMatter={{}}
          subPageTitle={null}
        />
      )}
    </div>
  )
}

export default NewsletterHero
