import Link from 'next/link'
import { useRouter } from 'next/router'
import useSiteText from '@/lib/use-site-text'

const LangSwitcher = () => {
  const { locale, asPath } = useRouter()
  const t = useSiteText()
  const target = locale === 'en' ? 'zh' : 'en'
  return (
    <Link
      href={asPath}
      locale={target}
      scroll={false}
      className='language-switch'
      aria-label={t.language}
      lang={target}
    >
      {target === 'en' ? 'EN' : '中文'}
    </Link>
  )
}
export default LangSwitcher
