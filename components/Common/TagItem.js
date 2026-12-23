import Link from 'next/link'
const TagItem = ({ tag, isNewsletter }) => (
  <Link
    href={
      isNewsletter
        ? { pathname: '/newsletter', query: { tag } }
        : `/tag/${encodeURIComponent(tag)}`
    }
    className='text-tag'
  >
    {tag}
  </Link>
)
export default TagItem
