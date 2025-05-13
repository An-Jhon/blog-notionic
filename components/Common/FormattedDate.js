import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import BLOG from '@/blog.config'

import dayjs from 'dayjs'
import localizedFormat from 'dayjs/plugin/localizedFormat'

dayjs.extend(localizedFormat)

export default function FormattedDate ({ date }) {
  const [ formattedDate, setFormattedDate ] = useState('')
  const { locale } = useRouter()

  useEffect(() => {
    const loadLocale = async () => {
      try {
        await import(`dayjs/locale/${locale}`)
        dayjs.locale(locale)
        setFormattedDate(dayjs(date).format('ll'))
      } catch (err) {
        console.warn(`dayjs locale \`${locale}\` not found`)
        // Fallback to default locale
        dayjs.locale('en')
        setFormattedDate(dayjs(date).format('ll'))
      }
    }
    loadLocale()
  }, [locale, date])

  return <span>{formattedDate}</span>
}
