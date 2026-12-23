import { useEffect, useMemo, useRef, useState } from 'react'
import { getPageTableOfContents } from 'notion-utils'
import getRecordValue from '@/lib/notion/getRecordValue'
import useSiteText from '@/lib/use-site-text'

export default function TableOfContents({ blockMap, frontMatter }) {
  const t = useSiteText()
  const nav = useRef(null)
  const [active, setActive] = useState('')
  const nodes = useMemo(() => {
    const blocks = blockMap?.block || {}
    const values = Object.values(blocks).map(getRecordValue).filter(Boolean)
    const page =
      getRecordValue(blocks[frontMatter.id]) ||
      values.find((block) => block.type === 'page' && block.content?.length)
    const result = page ? getPageTableOfContents(page, blockMap) : []
    if (result.length) return result
    return values
      .filter((block) =>
        ['header', 'sub_header', 'sub_sub_header'].includes(block.type)
      )
      .map((block) => ({
        id: block.id,
        text: (block.properties?.title || []).map((text) => text[0]).join(''),
        indentLevel: ['header', 'sub_header', 'sub_sub_header'].indexOf(
          block.type
        )
      }))
  }, [blockMap, frontMatter.id])
  useEffect(() => {
    const body = document.querySelector('.reading-body')
    if (!body || !nodes.length) return
    const article = body.closest('article')
    let headings = []
    let frame
    function update() {
      frame = null
      if (!headings.length) return
      // Use the last heading above the reading line, even after a large jump.
      const threshold = Math.min(100, window.innerHeight * 0.15)
      const atEnd =
        window.scrollY > 0 &&
        article.getBoundingClientRect().bottom <= window.innerHeight + 1
      let current = headings[0]
      for (const heading of headings) {
        if (!atEnd && heading.element.getBoundingClientRect().top > threshold)
          break
        current = heading
      }
      setActive(current.id)
    }
    function schedule() {
      if (frame == null) frame = requestAnimationFrame(update)
    }
    function connect() {
      headings = nodes
        .map(({ id }) => id.replaceAll('-', ''))
        .map((id) => ({
          id,
          element: body.querySelector('.notion-block-' + id)
        }))
        .filter(({ element }) => element)
      schedule()
    }
    const mutation = new MutationObserver(connect)
    mutation.observe(body, { childList: true, subtree: true })
    const resize = new ResizeObserver(schedule)
    resize.observe(article)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    connect()
    return () => {
      mutation.disconnect()
      resize.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
    }
  }, [nodes])

  useEffect(() => {
    const list = nav.current
    const link = list?.querySelector('[aria-current="location"]')
    if (!link) return
    const bounds = list.getBoundingClientRect()
    const item = link.getBoundingClientRect()
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top
    else if (item.bottom > bounds.bottom)
      list.scrollTop += item.bottom - bounds.bottom
  }, [active])

  if (!nodes.length) return null
  const scrollTo = (event, node) => {
    const id = node.id.replaceAll('-', '')
    const target = document.querySelector(`.notion-block-${id}`)
    if (!target) return
    event.preventDefault()
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches
    target.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start'
    })
  }
  return (
    <div className='reading-toc'>
      <h2>{t.toc}</h2>
      <nav ref={nav} aria-label={t.toc}>
        {nodes.map((node) => (
          <a
            key={node.id}
            href={`#${node.id.replaceAll('-', '')}`}
            data-indent={Math.min(node.indentLevel || 0, 2)}
            aria-current={
              active === node.id.replaceAll('-', '') ? 'location' : undefined
            }
            onClick={(event) => scrollTo(event, node)}
          >
            {node.text}
          </a>
        ))}
      </nav>
      <button
        type='button'
        onClick={() => window.scrollTo({ top: 0, behavior: 'auto' })}
      >
        {t.top}
      </button>
    </div>
  )
}
