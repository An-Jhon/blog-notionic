import { useTheme } from 'next-themes'
import { mapNotionImage } from '@/lib/notion/mapAttachment.mjs'
import useSiteText from '@/lib/use-site-text'
import PropTypes from 'prop-types'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/router'
import { Fragment, useEffect, useState } from 'react'
import Image from 'next/image'

import { NotionRenderer } from 'react-notion-x'

// 动态导入组件
const Code = dynamic(() => import('@/components/Post/Code'), { ssr: false })
const Collection = dynamic(() =>
  import('react-notion-x/build/third-party/collection').then((m) => m.Collection), 
  { ssr: false }
)
const Equation = dynamic(() =>
  import('react-notion-x/build/third-party/equation').then((m) => m.Equation), 
  { ssr: false }
)
const Pdf = dynamic(() =>
  import('react-notion-x/build/third-party/pdf').then((m) => m.Pdf), 
  { ssr: false }
)
const Modal = dynamic(() =>
  import('react-notion-x/build/third-party/modal').then((m) => m.Modal), 
  { ssr: false }
)

// 自定义链接组件
const Link = ({ href, children, ...rest }) => {
  // 提取域名并创建图标
  let icon = null;
  
  if (href) {
    try {
      const url = new URL(href);
      const domain = url.hostname.replace('www.', '');
      
      // 为常见网站使用预定义图标
      if (domain.includes('github.com') || domain.includes('githubusercontent.com')) {
        icon = (
          <span className="notion-link-icon github-icon">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0012 2z"></path>
            </svg>
          </span>
        );
      } 
      else if (domain.includes('pulsemcp')) {
        icon = <span className="notion-link-icon pulsemcp-icon">P</span>;
      } 
      else if (domain.includes('mcp.so')) {
        icon = <span className="notion-link-icon mcpso-icon">M</span>;
      } 
      else if (domain.includes('smithery')) {
        icon = <span className="notion-link-icon smithery-icon">🔨</span>;
      } 
      else if (domain.includes('glama')) {
        icon = <span className="notion-link-icon glama-icon">G</span>;
      } 
      else if (domain.includes('cursor')) {
        icon = <span className="notion-link-icon cursor-icon">▎</span>;
      }
      // 为任何其他域名自动创建图标（使用域名首字母）
      else {
        // 提取域名的第一个字母作为图标
        const firstLetter = domain.charAt(0).toUpperCase();
        icon = <span className="notion-link-icon auto-icon">{firstLetter}</span>;
      }
    } catch (e) {
      // 如果URL解析失败，不显示图标
      console.error('Failed to parse URL:', href);
    }
  }
  
  // 返回带图标的链接
  return (
    <a 
      href={href} 
      target="_blank" 
      rel="noopener noreferrer" 
      className="notion-link"
      {...rest}
    >
      {icon}
      {children}
    </a>
  )
}

// 自定义 Mention 组件，用于处理提及类型的块
const Mention = ({ value }) => {
  const { type, user, page, date, template_mention } = value || {}
  
  if (!type) return null
  
  // 根据提及类型渲染不同内容
  switch (type) {
    case 'user':
      return (
        <span className="notion-mention notion-mention-user">
          @{user?.name || '用户'}
        </span>
      )
    case 'page':
      return (
        <span className="notion-mention notion-mention-page">
          <a href={`/s/${page?.id?.replace(/-/g, '')}`}>
            {page?.title || '页面链接'}
          </a>
        </span>
      )
    case 'date':
      const dateString = date?.start || ''
      return (
        <span className="notion-mention notion-mention-date">
          {dateString}
          {date?.end ? ` → ${date.end}` : ''}
        </span>
      )
    case 'template_mention':
      return (
        <span className="notion-mention notion-mention-template">
          {template_mention?.type === 'template_mention_date' ? 
            template_mention?.template_mention_date || '日期' : 
            template_mention?.type === 'template_mention_user' ? 
              '用户' : '模板提及'}
        </span>
      )
    default:
      return null
  }
}

// 自定义图标组件
const PageIcon = ({ icon, className, ...rest }) => {
  if (!icon) return null
  
  // 处理 emoji 图标
  if (typeof icon === 'string') {
    return <span className={`notion-page-icon ${className || ''}`} {...rest}>{icon}</span>
  }
  
  // 处理外部图片图标
  if (icon.type === 'external' && icon.external?.url) {
    return (
      <span className={`notion-page-icon ${className || ''}`} {...rest}>
        <img 
          src={icon.external.url} 
          alt="Icon" 
          className="notion-page-icon-image"
          width={16}
          height={16}
        />
      </span>
    )
  }
  
  // 处理文件图片图标
  if (icon.type === 'file' && icon.file?.url) {
    return (
      <span className={`notion-page-icon ${className || ''}`} {...rest}>
        <img 
          src={icon.file.url} 
          alt="Icon" 
          className="notion-page-icon-image"
          width={16}
          height={16}
        />
      </span>
    )
  }
  
  return null
}

// 组合组件对象
const components = {
  Code,
  Collection,
  Equation,
  Pdf,
  Modal,
  // 添加自定义段落组件以解决 hydration 问题
  paragraph: ({ children, ...rest }) => (
    <p suppressHydrationWarning {...rest}>
      {children}
    </p>
  ),
  // 添加自定义 Mention 组件
  propertyMention: Mention,
  // 添加自定义链接组件
  link: Link,
  // 添加自定义图标组件
  pageIcon: PageIcon,
  // 添加自定义图片组件
  image: ({ src, alt, height, width, ...rest }) => (
    <img 
      src={src} 
      alt={alt || ''} 
      height={height} 
      width={width} 
      loading="lazy"
      {...rest}
    />
  ),
  // 自定义文本组件，解决hydration问题
  text: ({ children, id }) => {
    return (
      <span className="notion-text" id={id} suppressHydrationWarning>
        {children}
      </span>
    )
  },
  // 自定义链接组件，解决hydration问题
  nextLink: function Link({ href, as, passHref, prefetch, replace, scroll, shallow, locale, ...rest }) {
    return (
      <a
        href={href}
        target={href && href.startsWith('http') ? '_blank' : '_self'}
        rel={href && href.startsWith('http') ? 'noopener noreferrer' : ''}
        {...rest}
      />
    )
  },
  // 自定义图片组件，解决hydration问题
  nextImage: function Image({ src, alt, width, height, className, style, ...rest }) {
    return (
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        className={className}
        style={style}
        loading="lazy"
        {...rest}
      />
    )
  }
}

/**
 * Notion page renderer
 */
const NotionPageRenderer = ({ blockMap, frontMatter, collectionComponent }) => {
  const router = useRouter()
  const t = useSiteText()
  const { resolvedTheme } = useTheme()
  const [domLoaded, setDomLoaded] = useState(false)

  // 页面加载后再渲染，避免SSR和客户端渲染不一致的问题
  useEffect(() => {
    setDomLoaded(true)
  }, [])

  // 如果是客户端渲染但DOM还没加载完成，显示加载中
  if (!domLoaded) {
    return <div className="notion-container">{t.loading}…</div>
  }

  // 映射Notion页面URL
  const mapPageUrl = id => {
    return `/s/${id.replace(/-/g, '')}`
  }

  // 渲染Notion页面
  return (
    <div className="notion-container">
      <NotionRenderer
        recordMap={blockMap}
        mapPageUrl={mapPageUrl}
        components={collectionComponent ? { ...components, Collection: collectionComponent } : components}
        showTableOfContents={false}
        minTableOfContentsItems={3}
        fullPage={false}
        darkMode={resolvedTheme === 'dark'}
        previewImages={true}
        showCollectionViewDropdown={false}
        defaultPageIcon={null}
        defaultPageCover={null}
        defaultPageCoverPosition={0.5}
        mapImageUrl={mapNotionImage}
      />
    </div>
  )
}

export default NotionPageRenderer

NotionPageRenderer.propTypes = {
  collectionComponent: PropTypes.func,
  frontMatter: PropTypes.object.isRequired,
  blockMap: PropTypes.object.isRequired
}
