import { useEffect, useRef, useState } from 'react'
import Prism from 'prismjs'
import { getTextContent } from 'notion-utils'
import useSiteText from '@/lib/use-site-text'

export default function Code({ block }) {
  const t = useSiteText()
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
    <div className='code-block'>
      <div className='code-caption'>
        <span>{language === 'text' ? '' : language}</span>
        <button type='button' onClick={copy} aria-live='polite'>
          {status ? t[status] : t.copy}
        </button>
      </div>
      <pre className={`notion-code language-${language}`}>
        <code ref={codeRef} className={`language-${language}`}>
          {content}
        </code>
      </pre>
    </div>
  )
}
