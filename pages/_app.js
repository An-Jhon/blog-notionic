// 使用 prism-theme-vars 主题
import 'prism-theme-vars/base.css'
// Notion-related styles
import 'react-notion-x/src/styles.css'
import 'katex/dist/katex.min.css'
// 应用样式
import '@/styles/globals.css'
import '@/styles/notion.css'
import '@/styles/writing.css'
// 配置和组件
import BLOG from '@/blog.config'
import dynamic from 'next/dynamic'
import { ThemeProvider } from 'next-themes'
import Scripts from '@/components/Common/Scripts'
import { useRouter } from 'next/router'
import { useEffect } from 'react'
import { isDevelopment } from '@/lib/config'
import NProgress from 'nprogress'
import '@/styles/nprogress.css'
import Header from '@/components/NavBar/Header'
import Footer from '@/components/NavBar/Footer'
import { HomeHeader } from '@/components/NavBar/Home'
import { initClient } from '@/lib/client-fixed'

// 动态导入分析组件
const Ackee = dynamic(() => import('@/components/Common/Ackee'), { ssr: false })
const Gtag = dynamic(() => import('@/components/Common/Gtag'), { ssr: false })

// 导入 Prism，仅在客户端执行
if (typeof window !== 'undefined') {
  require('../lib/prism-init')
}

const MyApp = ({ Component, pageProps }) => {
  const router = useRouter()
  const fillHeight = ['/interests', '/projects'].includes(router.pathname)

  useEffect(() => {
    const handleRouteChange = (url) => {
      if (isDevelopment) {
        console.log(`Loading: ${url}`)
      }
    }
    router.events.on('routeChangeStart', handleRouteChange)
    return () => {
      router.events.off('routeChangeStart', handleRouteChange)
    }
  }, [router.events])

  // 客户端初始化
  useEffect(() => {
    // 只在客户端执行初始化
    initClient()
  }, [])

  return (
    <ThemeProvider
      attribute='class'
      defaultTheme='light'
      storageKey='gravity-theme'
      enableColorScheme={false}
      enableSystem={false}
    >
      <div className={`site-shell min-h-screen${fillHeight ? ' flex flex-col' : ''}${router.pathname === '/' ? ' site-shell-home' : ''}`}>
        {BLOG.analytics && BLOG.analytics.provider === 'ackee' && (
          <Ackee
            ackeeServerUrl={BLOG.analytics.ackeeConfig.dataAckeeServer}
            ackeeDomainId={BLOG.analytics.ackeeConfig.domainId}
          />
        )}
        {BLOG.analytics && BLOG.analytics.provider === 'ga' && <Gtag />}
        {router.pathname === '/' ? <HomeHeader /> : <Header isNewsletter={pageProps.post?.type?.[0] === 'Newsletter'} />}
        <Component {...pageProps} />
        {router.pathname !== '/' ? <Footer /> : null}
        <Scripts />
      </div>
    </ThemeProvider>
  )
}

export default MyApp
