import Link from 'next/link'
import BLOG from '@/blog.config'
import useSiteText from '@/lib/use-site-text'
import Container from '@/components/Container'

const copy = {
  zh: {
    hello: '你好，我是 Anjhon。',
    intro:
      '学英语，拍照片，偶尔写点代码。英语书翻过了 abandon 那一页，照片也没那么糊了。',
    camera:
      '喜欢带着相机出门。哪怕最后一张也没拍，走路的时候，也会多看两眼树影落在了哪面墙上。',
    writing:
      '有些问题，第一次解决花了一个下午，第二次又花了一个下午。后来我就开始写下来。从 Git 到机器学习，也有几篇英语笔记。',
    journal:
      '读到舍不得翻过去的一页，或是回家路上突然想通的一件小事，都放在这里。短的只有一句。',
    interests:
      '书架上有读完的，也有翻了几页就搁下的。歌倒是听得很勤，喜欢的那几首能听上好多年。',
    site: '这个博客始于 2021 年。我在 Notion 里写作，用 Notionic 搭了这个站。',
    contact: '想聊聊，或者发现哪里写错了，欢迎来信。'
  },
  en: {
    hello: 'Hi, I’m Anjhon.',
    intro:
      'I study English, take photos and occasionally write code. I’ve made it past “abandon” in the dictionary, and most of my portraits are in focus now.',
    camera:
      'I like taking my camera on walks. Even when I come home without a single picture, I notice which walls catch the shadows of the trees.',
    writing:
      'Sometimes I spend an afternoon solving a problem, then another afternoon solving it again. So I started taking notes on Git, machine learning and the occasional point of English grammar.',
    journal:
      'A passage that kept me on the same page, a thought that fell into place on the way home. Sometimes a single sentence.',
    interests:
      'Some books I’ve finished, others I’ve barely started. My favourite songs, though, stay on repeat for years.',
    site: 'I started this blog in 2021. I write in Notion and build the site with Notionic.',
    contact: 'If you spot a mistake or just want to say hello, drop me a line.'
  }
}

export default function About() {
  const t = useSiteText()
  const text = t.locale === 'en-US' ? copy.en : copy.zh
  return (
    <Container title={t.about} description={text.intro}>
      <section className='archive-page about-page'>
        <div className='archive-heading'>
          <h1>{t.about}</h1>
        </div>
        <div className='about-intro'>
          <h2>{text.hello}</h2>
          <p>{text.intro}</p>
          <p>{text.camera}</p>
        </div>
        {[
          ['search', t.articles, text.writing],
          ['newsletter', t.newsletter, text.journal],
          ['interests', t.interests, text.interests]
        ].map(([path, label, body]) => (
          <div className='about-row' key={path}>
            <Link href={`/${path}`}>
              {label} <span aria-hidden='true'>↗</span>
            </Link>
            <p>{body}</p>
          </div>
        ))}
        <div className='about-colophon'>
          <p>{text.site}</p>
          <p>
            {text.contact} <a href={`mailto:${BLOG.email}`}>{BLOG.email}</a>
          </p>
        </div>
      </section>
    </Container>
  )
}
