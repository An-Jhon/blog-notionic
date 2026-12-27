import { useEffect, useRef, useState } from 'react'
import CodeMap from './CodeMap'
import Prism from 'prismjs'
import { getTextContent } from 'notion-utils'
import useSiteText from '@/lib/use-site-text'

export default function Code({ block }) {
  const t = useSiteText()
  const viewport = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const [long, setLong] = useState(false)
  const [wrap, setWrap] = useState(null)
  const [mobile, setMobile] = useState(false)
  const wrapped = wrap ?? mobile
  useEffect(() => {
    const screen = window.matchMedia('(max-width: 760px)')
    const update = () => setMobile(screen.matches)
    update()
    screen.addEventListener('change', update)
    return () => screen.removeEventListener('change', update)
  }, [])
  const codeRef = useRef(null)
  const [status, setStatus] = useState('')
  const content = getTextContent(block.properties?.title || [])
  const sourceLanguage = getTextContent(
    block.properties?.language || []
  ).toLowerCase()
  const aliases = {
    'plain text': 'text',
    shell: 'bash',
    'c++': 'cpp',
    'c#': 'csharp',
    'java/c/c++/c#': 'clike'
  }
  const language = aliases[sourceLanguage] || sourceLanguage || 'text'
  useEffect(() => {
    if (codeRef.current && Prism.languages[language])
      Prism.highlightElement(codeRef.current)
  }, [content, language])
  useEffect(() => {
    const pre = viewport.current
    const measure = () => {
      const limit = parseFloat(
        getComputedStyle(pre).getPropertyValue('--code-limit')
      )
      setLong(pre.scrollHeight > limit + 1)
    }
    const resize = new ResizeObserver(measure)
    resize.observe(pre)
    resize.observe(codeRef.current)
    return () => resize.disconnect()
  }, [])
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 1800)
    return () => window.clearTimeout(timer)
  }, [status])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setStatus('copied')
    } catch {
      setStatus('copyFailed')
    }
  }
  return (
    <div
      className='code-block'
      data-expanded={expanded && long}
      data-wrap={wrapped}
    >
      <div className='code-caption'>
        <span>{language}</span>
        <div className='code-actions'>
          {long && (
            <button
              type='button'
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? t.collapseCode : t.expandCode}
            </button>
          )}
          <button
            type='button'
            title={t.wrapCode}
            aria-label={t.wrapCode}
            aria-pressed={wrapped}
            onClick={() => setWrap(!wrapped)}
          >
            <svg
              width='16'
              height='16'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='1.6'
              strokeLinecap='round'
              strokeLinejoin='round'
              aria-hidden='true'
            >
              <path d='M3 5h18M3 11h14a4 4 0 0 1 0 8h-5m3-3-3 3 3 3M3 18h4' />
            </svg>
          </button>
          <button type='button' onClick={copy} aria-live='polite'>
            <svg
              width='15'
              height='15'
              viewBox='0 0 20 20'
              fill='none'
              stroke='currentColor'
              strokeWidth='1.5'
              strokeLinecap='round'
              strokeLinejoin='round'
              aria-hidden='true'
            >
              {status === 'copied' ? (
                <path d='m4 10 4 4 8-9' />
              ) : (
                <>
                  <rect x='7' y='7' width='10' height='10' rx='2' />
                  <path d='M4 13a2 2 0 0 1-1-1.75V5a2 2 0 0 1 2-2h6.25A2 2 0 0 1 13 4' />
                </>
              )}
            </svg>
            {status ? t[status] : t.copy}
          </button>
        </div>
      </div>
      <div className='code-viewport'>
        <pre
          ref={viewport}
          tabIndex={0}
          className={`notion-code language-${language}`}
        >
          <code ref={codeRef} className={`language-${language}`}>
            {content}
          </code>
        </pre>
        {long && !expanded && !mobile && (
          <CodeMap viewport={viewport} content={content} wrapped={wrapped} />
        )}
      </div>
    </div>
  )
}
