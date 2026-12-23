import { useRouter } from 'next/router'
import BLOG from '@/blog.config'

export default function FormattedDate({ date }) {
  const { locale } = useRouter()
  const value = new Date(date)
  if (!date || Number.isNaN(value.getTime())) return null
  const label = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
    year: 'numeric',
    month: locale === 'en' ? 'short' : '2-digit',
    day: '2-digit',
    timeZone: BLOG.timezone
  }).format(value)
  return <time dateTime={value.toISOString()}>{label}</time>
}
