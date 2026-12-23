import BLOG from '@/blog.config'

export function groupMonths(posts, locale) {
  const formatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    timeZone: BLOG.timezone
  })
  const months = new Map()
  for (const post of posts) {
    const month = formatter.format(post.date)
    if (!months.has(month)) months.set(month, [])
    months.get(month).push(post)
  }
  return Array.from(months, ([month, entries]) => ({ month, entries }))
}
