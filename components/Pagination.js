import Link from 'next/link'
import BLOG from '@/blog.config'
import { lang } from '@/lib/lang'
import { useRouter } from 'next/router'
import { ChevronRightIcon, ChevronLeftIcon } from '@heroicons/react/outline'

const Pagination = ({ page, showNext }) => {
  const { locale } = useRouter()
  const t = lang[locale]
  const currentPage = +page
  let additionalClassName = 'justify-between'
  if (currentPage === 1 && showNext) additionalClassName = 'justify-end'
  if (currentPage !== 1 && !showNext) additionalClassName = 'justify-start'
  return (
    <div
      className={`mt-8 flex text-sm font-medium uppercase tracking-[0.14em] text-[color:var(--site-text)] ${additionalClassName}`}
    >
      {currentPage !== 1 && (
        <Link scroll={false}
          href={
            currentPage - 1 === 1
              ? `${BLOG.path || '/'}`
              : `/page/${currentPage - 1}`
          }
        >
          <button rel='prev' className='site-surface rounded-full px-5 py-3 hover:border-[color:var(--site-accent)]'>
            <ChevronLeftIcon className='inline-block mb-1 h-5 w-5' />{' '}
            {t.PAGINATION.PREV}
          </button>
        </Link>
      )}
      {showNext && (
        <Link href={`/page/${currentPage + 1}`} scroll={false}>
          <button rel='next' className='site-surface rounded-full px-5 py-3 hover:border-[color:var(--site-accent)]'>
            {t.PAGINATION.NEXT}{' '}
            <ChevronRightIcon className='inline-block mb-1 h-5 w-5' />
          </button>
        </Link>
      )}
    </div>
  )
}

export default Pagination
