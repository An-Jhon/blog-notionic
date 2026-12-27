import Container from '@/components/Container'
import useSiteText from '@/lib/use-site-text'

export default function Projects() {
  const t = useSiteText()
  return (
    <Container title={t.projects} description={t.comingSoon}>
      <section className='archive-page'>
        <div className='archive-heading'>
          <h1>{t.projects}</h1>
        </div>
        <p className='text-[var(--site-muted)]'>{t.comingSoon}</p>
      </section>
    </Container>
  )
}
