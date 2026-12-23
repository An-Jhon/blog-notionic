import Document, { Html, Head, Main, NextScript } from 'next/document'
import BLOG from '@/blog.config'

const cjkClassName = ['zh', 'zh-cn', 'zh-tw', 'zh-hk', 'ko', 'ja'].some(
  (value) =>
    String(BLOG.lang || '')
      .toLowerCase()
      .includes(value)
)
  ? 'cjk-compact-spacing'
  : ''

class MyDocument extends Document {
  static async getInitialProps(ctx) {
    const initialProps = await Document.getInitialProps(ctx)
    return { ...initialProps }
  }

  render() {
    return (
      <Html
        lang={
          (this.props.locale || this.props.__NEXT_DATA__?.locale) === 'en'
            ? 'en'
            : 'zh-CN'
        }
        className={BLOG.appearance === 'dark' ? 'dark' : undefined}
      >
        <Head>
          <link rel='icon' href='/favicon.ico' />
          <link rel='icon' href='/favicon.svg' type='image/svg+xml' />
          <link
            rel='apple-touch-icon'
            sizes='192x192'
            href='/favicon.png'
          ></link>
          <link
            rel='alternate'
            type='application/rss+xml'
            title='RSS 2.0'
            href='/feed'
          ></link>
        </Head>
        <body
          className={`${
            BLOG.font === 'serif' ? 'font-serif' : 'font-sans'
          } ${cjkClassName}`}
        >
          <Main />
          <NextScript />
        </body>
      </Html>
    )
  }
}

export default MyDocument
