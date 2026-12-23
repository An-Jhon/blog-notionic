import Image from 'next/image'
import Container from '@/components/Container'
import NotionRenderer from '@/components/Post/NotionRenderer'
import useSiteText from '@/lib/use-site-text'

export default function Section({ post, blockMap, galleries }) {
  const t = useSiteText()
  const title = t[post.slug] || post.title
  const books = post.slug === 'books'
  function Gallery({ block }) {
    const gallery = galleries[block.id]
    if (!gallery) return null
    return (
      <section className='section-gallery'>
        {!books && <h2>{gallery.title}</h2>}
        <div className='section-items'>
          {gallery.items.map((item) => (
            <a
              key={item.id}
              href={item.href}
              target={item.href.startsWith('/') ? undefined : '_blank'}
              rel='noopener noreferrer'
            >
              <span
                className={books ? 'section-cover' : 'section-avatar'}
                aria-hidden='true'
              >
                {Array.from(item.name)[0]}
                {item.image && (
                  <Image
                    unoptimized
                    width={books ? 64 : 40}
                    height={books ? 96 : 40}
                    loading='lazy'
                    src={item.image}
                    alt=''
                    onError={(event) => {
                      event.currentTarget.hidden = true
                    }}
                  />
                )}
              </span>
              <span>
                <strong>{item.name}</strong>
                {item.description && <small>{item.description}</small>}
                {item.status && <small>{t[item.status] || item.status}</small>}
              </span>
            </a>
          ))}
        </div>
      </section>
    )
  }
  return (
    <Container title={title} description={post.summary}>
      <section className='archive-page section-page'>
        <div className='archive-heading'>
          <h1>{title}</h1>
        </div>
        <div className='reading-body'>
          <NotionRenderer
            collectionComponent={galleries ? Gallery : undefined}
            blockMap={blockMap}
            frontMatter={post}
          />
        </div>
      </section>
    </Container>
  )
}
