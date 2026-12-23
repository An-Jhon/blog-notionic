# Homepage UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh the homepage UI into a brand-first, reading-forward layout while preserving the current Notion content flow and keeping the site deployable on Vercel.

**Architecture:** Add a small homepage-specific view-model layer on top of the existing post pipeline, then build homepage-only UI components that consume that view model. Keep route behavior stable by making `/` a curated homepage slice and letting `/page/[page]` paginate the remaining canonical posts after homepage consumption.

**Tech Stack:** Next.js Pages Router, React 18, Tailwind CSS, existing Notion data helpers, Node built-in `node:test`, Vercel-friendly static generation/ISR

---

## File Structure

**Create**

- `lib/homepage/config.mjs`
- `lib/homepage/site-config.mjs`
- `lib/homepage/selectHomepageContent.mjs`
- `tests/homepage-config.test.mjs`
- `tests/homepage-selection.test.mjs`
- `components/Home/SignatureHero.js`
- `components/Home/StatusCard.js`
- `components/Home/FeaturedPost.js`
- `components/Home/EditorialFeed.js`
- `components/Home/EditorialPostCard.js`
- `components/Home/SectionHeading.js`
- `public/images/home/hero-panel.svg`
- `styles/homepage.css`

**Modify**

- `pages/index.js`
- `pages/page/[page].js`
- `components/Pagination.js`
- `components/NavBar/Header.js`
- `components/NavBar/Footer.js`
- `pages/_app.js`

**Responsibility split**

- `lib/homepage/config.mjs`: resolve locale-aware homepage copy/config, expose helper-level destination validation, expose base-path-safe internal href helpers, and expose one homepage config API.
- `lib/homepage/site-config.mjs`: hold the locale-aware homepage copy and visual asset config.
- `lib/homepage/selectHomepageContent.mjs`: select featured post, build feed posts, compute homepage-consumed IDs, and slice archive pages without duplicates.
- `components/Home/*`: homepage-only presentation layer. Do not expand shared article cards for homepage-specific hierarchy.
- `pages/index.js`: fetch posts, resolve homepage config, build homepage view model, render homepage sections.
- `pages/page/[page].js`: paginate the remaining canonical posts after homepage consumption.
- `styles/homepage.css`: homepage-specific design tokens and section classes without overloading existing global blog styles.

## Task 1: Homepage Config Contract

**Files:**

- Create: `lib/homepage/config.mjs`
- Create: `lib/homepage/site-config.mjs`
- Create: `tests/homepage-config.test.mjs`

- [ ] **Step 1: Write the failing locale and destination tests**

```js
// tests/homepage-config.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  resolveHomepageConfig,
  isHomepageDestinationValid,
  normalizeHomepageConfig,
  withBasePath
} from '../lib/homepage/config.mjs'

const baseConfig = {
  defaultLocale: 'en',
  locales: {
    en: {
      heroEyebrow: 'Engineer / Writer / Builder',
      heroTitle: 'Building systems and writing about them.',
      heroIntro: 'Long-form notes on AI systems, engineering, and writing.',
      heroChips: ['AI Systems', 'LLM', 'Writing', 'Shanghai'],
      primaryCtaLabel: 'Read Articles',
      primaryCtaHref: '#latest-writing',
      secondaryCtaLabel: null,
      secondaryCtaHref: null,
      statusCardEyebrow: 'Now',
      statusCardTitle: 'Focused on',
      archiveCtaLabel: 'Browse Archive',
      featuredLabel: 'Start Here',
      latestWritingLabel: 'Latest Writing'
    },
    zh: {
      heroEyebrow: '工程 / 写作 / 构建',
      heroTitle: '构建系统，也写下思考。',
      heroIntro: '围绕 AI 系统、工程实践和长期写作展开。',
      heroChips: ['AI Systems', 'LLM', 'Writing', 'Shanghai'],
      primaryCtaLabel: '开始阅读',
      primaryCtaHref: '#latest-writing',
      statusCardEyebrow: '近况',
      statusCardTitle: '当前专注',
      archiveCtaLabel: '继续阅读'
    }
  },
  heroVisual: {
    src: '/images/home/hero-panel.svg',
    alt: 'Abstract editorial homepage panel'
  }
}

test('resolveHomepageConfig falls back to the default locale', () => {
  const resolved = resolveHomepageConfig(baseConfig, 'zh')

  assert.equal(resolved.heroTitle, '构建系统，也写下思考。')
  assert.equal(resolved.secondaryCtaLabel, null)
  assert.equal(resolved.featuredLabel, 'Start Here')
})

test('normalizeHomepageConfig keeps optional secondary CTA optional', () => {
  const resolved = normalizeHomepageConfig({
    ...baseConfig,
    locales: {
      en: {
        ...baseConfig.locales.en,
        secondaryCtaLabel: undefined,
        secondaryCtaHref: undefined
      }
    }
  }, 'en')

  assert.equal(resolved.secondaryCtaLabel, null)
  assert.equal(resolved.secondaryCtaHref, null)
})

test('isHomepageDestinationValid accepts existing routes and page anchors only', () => {
  const validRoutes = ['/', '/search', '/newsletter']
  const validAnchors = ['#latest-writing', '#featured']

  assert.equal(isHomepageDestinationValid('/search', validRoutes, validAnchors), true)
  assert.equal(isHomepageDestinationValid('#latest-writing', validRoutes, validAnchors), true)
  assert.equal(isHomepageDestinationValid('/missing', validRoutes, validAnchors), false)
  assert.equal(isHomepageDestinationValid('https://external.site', validRoutes, validAnchors), false)
})

test('withBasePath preserves root deployments and sub-path deployments', () => {
  assert.equal(withBasePath('', '/search'), '/search')
  assert.equal(withBasePath('/blog', '/'), '/blog')
  assert.equal(withBasePath('/blog', '/search'), '/blog/search')
  assert.equal(withBasePath('/blog/', 'page/2'), '/blog/page/2')
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
node --test tests/homepage-config.test.mjs
```

Expected:

- Fail with `ERR_MODULE_NOT_FOUND` or missing export errors for `lib/homepage/config.mjs`

- [ ] **Step 3: Implement the homepage config helpers**

```js
// lib/homepage/config.mjs
const DEFAULT_COPY_LABELS = {
  featuredLabel: 'Start Here',
  latestWritingLabel: 'Latest Writing'
}

function toLookup(values = []) {
  return values instanceof Set ? values : new Set(values)
}

function mergeLocaleEntry(defaultEntry, localeEntry = {}) {
  return {
    ...defaultEntry,
    ...localeEntry,
    featuredLabel: localeEntry.featuredLabel ?? defaultEntry.featuredLabel ?? DEFAULT_COPY_LABELS.featuredLabel,
    latestWritingLabel:
      localeEntry.latestWritingLabel ??
      defaultEntry.latestWritingLabel ??
      DEFAULT_COPY_LABELS.latestWritingLabel
  }
}

export function isHomepageDestinationValid(href, validRoutes, validAnchors) {
  if (!href) return false
  if (href.startsWith('#')) return toLookup(validAnchors).has(href)
  if (!href.startsWith('/')) return false
  return toLookup(validRoutes).has(href)
}

export function withBasePath(basePath = '', href = '/') {
  if (!href) return basePath || '/'
  if (href.startsWith('#')) return href

  const normalizedBase = basePath ? `/${basePath.replace(/^\/|\/$/g, '')}` : ''
  const normalizedHref = href.startsWith('/') ? href : `/${href}`
  if (normalizedHref === '/') return normalizedBase || '/'

  return `${normalizedBase}${normalizedHref}` || '/'
}

export function normalizeHomepageConfig(config, locale) {
  const defaultLocale = config.defaultLocale
  const defaultEntry = config.locales[defaultLocale]
  const localeEntry = config.locales[locale] || {}
  const merged = mergeLocaleEntry(defaultEntry, localeEntry)

  return {
    ...merged,
    secondaryCtaLabel: merged.secondaryCtaLabel ?? null,
    secondaryCtaHref: merged.secondaryCtaHref ?? null,
    heroVisual: config.heroVisual
  }
}

export function resolveHomepageConfig(config, locale) {
  return normalizeHomepageConfig(config, locale)
}
```

```js
// lib/homepage/site-config.mjs
const homepageConfig = {
  defaultLocale: 'en',
  locales: {
    en: {
      heroEyebrow: 'Engineer / Writer / Builder',
      heroTitle: 'Building systems and writing about them.',
      heroIntro: 'Long-form notes on AI systems, engineering, and writing.',
      heroChips: ['AI Systems', 'LLM', 'Writing', 'Shanghai'],
      primaryCtaLabel: 'Read Articles',
      primaryCtaHref: '#latest-writing',
      secondaryCtaLabel: null,
      secondaryCtaHref: null,
      statusCardEyebrow: 'Now',
      statusCardTitle: 'Focused on',
      archiveCtaLabel: 'Browse Archive',
      featuredSlug: 'git-use',
      featuredLabel: 'Start Here',
      latestWritingLabel: 'Latest Writing',
      footerNote: 'Built with Notion as the writing backend.'
    }
  },
  heroVisual: {
    src: '/images/home/hero-panel.svg',
    alt: 'Abstract editorial homepage panel'
  }
}

export default homepageConfig
```

- [ ] **Step 4: Re-run the tests**

Run:

```bash
node --test tests/homepage-config.test.mjs
```

Expected:

- PASS for all homepage config tests

- [ ] **Step 5: Commit**

```bash
git add lib/homepage/config.mjs lib/homepage/site-config.mjs tests/homepage-config.test.mjs
git commit -m "test: add homepage config contract"
```

## Task 2: Homepage Selection and Archive Handoff

**Files:**

- Create: `lib/homepage/selectHomepageContent.mjs`
- Create: `tests/homepage-selection.test.mjs`

- [ ] **Step 1: Write the failing homepage selection tests**

```js
// tests/homepage-selection.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildHomepageContent,
  sliceArchivePage
} from '../lib/homepage/selectHomepageContent.mjs'

function post(id, slug, date) {
  return {
    id,
    slug,
    title: slug,
    summary: `${slug} summary`,
    date,
    status: ['Published'],
    type: ['Post']
  }
}

const posts = [
  post('1', 'alpha', 700),
  post('2', 'beta', 600),
  post('3', 'gamma', 500),
  post('4', 'delta', 400),
  post('5', 'epsilon', 300),
  post('6', 'zeta', 200),
  post('7', 'eta', 100),
  post('8', 'theta', 50)
]

test('buildHomepageContent excludes featured post from the feed', () => {
  const result = buildHomepageContent(posts, 'gamma', 6)

  assert.equal(result.featuredPost.slug, 'gamma')
  assert.equal(result.feedPosts.length, 6)
  assert.equal(result.feedPosts.some((entry) => entry.slug === 'gamma'), false)
  assert.deepEqual(result.consumedIds, ['3', '1', '2', '4', '5', '6', '7'])
})

test('buildHomepageContent falls back to the latest eligible post', () => {
  const result = buildHomepageContent(posts, 'missing', 6)
  assert.equal(result.featuredPost.slug, 'alpha')
})

test('buildHomepageContent degrades cleanly when there are fewer than seven posts', () => {
  const result = buildHomepageContent(posts.slice(0, 3), 'alpha', 6)
  assert.equal(result.featuredPost.slug, 'alpha')
  assert.equal(result.feedPosts.length, 2)
})

test('sliceArchivePage starts after the homepage-consumed set', () => {
  const homepage = buildHomepageContent(posts, 'gamma', 6)
  const page2 = sliceArchivePage(homepage.remainingPosts, 2, 10)

  assert.deepEqual(page2.posts.map((entry) => entry.slug), ['theta'])
  assert.equal(page2.showNext, false)
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
node --test tests/homepage-selection.test.mjs
```

Expected:

- Fail with missing module or missing export errors for `lib/homepage/selectHomepageContent.mjs`

- [ ] **Step 3: Implement the homepage selection helpers**

```js
// lib/homepage/selectHomepageContent.mjs
function findFeaturedPost(posts, featuredSlug) {
  const configured = posts.find((post) => post.slug === featuredSlug)
  return configured || posts[0] || null
}

export function buildHomepageContent(posts, featuredSlug, feedCount = 6) {
  const eligiblePosts = [...posts]
  const featuredPost = findFeaturedPost(eligiblePosts, featuredSlug)

  if (!featuredPost) {
    return {
      featuredPost: null,
      feedPosts: [],
      remainingPosts: [],
      consumedIds: []
    }
  }

  const remainingAfterFeatured = eligiblePosts.filter((post) => post.id !== featuredPost.id)
  const feedPosts = remainingAfterFeatured.slice(0, feedCount)
  const consumedIds = [featuredPost.id, ...feedPosts.map((post) => post.id)]
  const remainingPosts = eligiblePosts.filter((post) => !consumedIds.includes(post.id))

  return {
    featuredPost,
    feedPosts,
    remainingPosts,
    consumedIds
  }
}

export function sliceArchivePage(remainingPosts, pageNumber, pageSize) {
  const pageIndex = Math.max(pageNumber - 2, 0)
  const start = pageIndex * pageSize
  const end = start + pageSize
  const posts = remainingPosts.slice(start, end)

  return {
    posts,
    showNext: end < remainingPosts.length
  }
}
```

- [ ] **Step 4: Re-run the tests**

Run:

```bash
node --test tests/homepage-selection.test.mjs
```

Expected:

- PASS for all homepage selection and archive handoff tests

- [ ] **Step 5: Commit**

```bash
git add lib/homepage/selectHomepageContent.mjs tests/homepage-selection.test.mjs
git commit -m "test: define homepage selection rules"
```

## Task 3: Homepage Presentation Components

**Files:**

- Create: `components/Home/SignatureHero.js`
- Create: `components/Home/StatusCard.js`
- Create: `components/Home/FeaturedPost.js`
- Create: `components/Home/EditorialFeed.js`
- Create: `components/Home/EditorialPostCard.js`
- Create: `components/Home/SectionHeading.js`
- Create: `public/images/home/hero-panel.svg`
- Create: `styles/homepage.css`
- Modify: `pages/_app.js`

- [ ] **Step 1: Add the homepage section primitives**

```jsx
// components/Home/SectionHeading.js
const SectionHeading = ({ eyebrow, title, action }) => {
  return (
    <div className='homepage-section-heading'>
      <div>
        {eyebrow ? <p className='homepage-eyebrow'>{eyebrow}</p> : null}
        <h2 className='homepage-section-title'>{title}</h2>
      </div>
      {action || null}
    </div>
  )
}

export default SectionHeading
```

```jsx
// components/Home/StatusCard.js
const StatusCard = ({ eyebrow, title, items = [] }) => {
  return (
    <div className='homepage-status-card'>
      {eyebrow ? <p className='homepage-status-eyebrow'>{eyebrow}</p> : null}
      <p className='homepage-status-title'>{title}</p>
      <ul className='homepage-status-list'>
        {items.map((item) => (
          <li key={item} className='homepage-status-item'>{item}</li>
        ))}
      </ul>
    </div>
  )
}

export default StatusCard
```

```jsx
// components/Home/SignatureHero.js
import Link from 'next/link'
import Image from 'next/image'
import BLOG from '@/blog.config'
import StatusCard from './StatusCard'
import { isHomepageDestinationValid, withBasePath } from '@/lib/homepage/config.mjs'

const SignatureHero = ({ config, routeState }) => {
  const {
    heroEyebrow,
    heroTitle,
    heroIntro,
    heroChips,
    primaryCtaLabel,
    primaryCtaHref,
    secondaryCtaLabel,
    secondaryCtaHref,
    heroVisual
  } = config
  const showSecondaryCta =
    secondaryCtaHref &&
    secondaryCtaLabel &&
    isHomepageDestinationValid(secondaryCtaHref, routeState.validRoutes, routeState.validAnchors)
  const showPrimaryCta = isHomepageDestinationValid(primaryCtaHref, routeState.validRoutes, routeState.validAnchors)
  const primaryHref = showPrimaryCta
    ? (primaryCtaHref.startsWith('#') ? primaryCtaHref : withBasePath(BLOG.path, primaryCtaHref))
    : '#latest-writing'
  const secondaryHref = showSecondaryCta
    ? (secondaryCtaHref.startsWith('#') ? secondaryCtaHref : withBasePath(BLOG.path, secondaryCtaHref))
    : null

  return (
    <section className='homepage-hero'>
      <div className='homepage-hero-copy'>
        <p className='homepage-eyebrow'>{heroEyebrow}</p>
        <h1 className='homepage-hero-title'>{heroTitle}</h1>
        <p className='homepage-hero-intro'>{heroIntro}</p>
        <ul className='homepage-chip-list'>
          {heroChips.map((chip) => <li key={chip} className='homepage-chip'>{chip}</li>)}
        </ul>
        <div className='homepage-hero-actions'>
          <Link href={primaryHref} className='homepage-primary-cta'>{primaryCtaLabel}</Link>
          {showSecondaryCta ? (
            <Link href={secondaryHref} className='homepage-secondary-cta'>{secondaryCtaLabel}</Link>
          ) : null}
        </div>
      </div>
      <div className='homepage-hero-visual'>
        <Image
          src={heroVisual.src}
          alt={heroVisual.alt}
          fill
          priority
          className='homepage-hero-image'
        />
        <StatusCard eyebrow={config.statusCardEyebrow} title={config.statusCardTitle} items={heroChips.slice(0, 3)} />
      </div>
    </section>
  )
}

export default SignatureHero
```

```jsx
// components/Home/FeaturedPost.js
import Link from 'next/link'
import BLOG from '@/blog.config'
import FormattedDate from '@/components/Common/FormattedDate'
import { withBasePath } from '@/lib/homepage/config.mjs'

const FeaturedPost = ({ label, post }) => {
  if (!post) return null

  return (
    <section className='homepage-featured' aria-labelledby='featured-post-title'>
      <p className='homepage-eyebrow'>{label}</p>
      <Link href={withBasePath(BLOG.path, `/${post.slug}`)} className='homepage-featured-link'>
        <h2 id='featured-post-title' className='homepage-featured-title'>{post.title}</h2>
        {post.summary ? <p className='homepage-featured-summary'>{post.summary}</p> : null}
        <div className='homepage-featured-meta'>
          <FormattedDate date={post.date} />
          {post.tags?.length ? <span>{post.tags.join(' / ')}</span> : null}
        </div>
      </Link>
    </section>
  )
}

export default FeaturedPost
```

```jsx
// components/Home/EditorialPostCard.js
import Link from 'next/link'
import BLOG from '@/blog.config'
import FormattedDate from '@/components/Common/FormattedDate'
import { withBasePath } from '@/lib/homepage/config.mjs'

const variantClass = {
  large: 'homepage-post-card-large',
  medium: 'homepage-post-card-medium',
  compact: 'homepage-post-card-compact'
}

const EditorialPostCard = ({ post, variant }) => {
  return (
    <article className={`homepage-post-card ${variantClass[variant]}`}>
      <Link href={withBasePath(BLOG.path, `/${post.slug}`)} className='homepage-post-link'>
        <div className='homepage-post-meta'>
          <FormattedDate date={post.date} />
          {post.tags?.length ? <span>{post.tags.join(' / ')}</span> : null}
        </div>
        <h3 className='homepage-post-title'>{post.title}</h3>
        {post.summary ? <p className='homepage-post-summary'>{post.summary}</p> : null}
      </Link>
    </article>
  )
}

export default EditorialPostCard
```

```jsx
// components/Home/EditorialFeed.js
import SectionHeading from './SectionHeading'
import EditorialPostCard from './EditorialPostCard'
import Link from 'next/link'
import BLOG from '@/blog.config'
import { withBasePath } from '@/lib/homepage/config.mjs'

const EditorialFeed = ({ title, posts, showNext }) => {
  const [first, second, third, ...rest] = posts

  return (
    <section id='latest-writing' className='homepage-feed'>
      <SectionHeading title={title.label} />
      {first ? <EditorialPostCard post={first} variant='large' /> : null}
      <div className='homepage-feed-row'>
        {second ? <EditorialPostCard post={second} variant='medium' /> : null}
        {third ? <EditorialPostCard post={third} variant='medium' /> : null}
      </div>
      <div className='homepage-feed-list'>
        {rest.map((post) => <EditorialPostCard key={post.id} post={post} variant='compact' />)}
      </div>
      {showNext ? (
        <div className='homepage-feed-more'>
          <Link href={withBasePath(BLOG.path, '/page/2')} className='homepage-secondary-cta'>{title.archiveCtaLabel}</Link>
        </div>
      ) : null}
    </section>
  )
}

export default EditorialFeed
```

- [ ] **Step 2: Add homepage-specific style tokens and import them**

```css
/* styles/homepage.css */
:root {
  --home-bg: #f7f6f2;
  --home-surface: rgba(255, 255, 255, 0.72);
  --home-ink: #171717;
  --home-muted: #5f6b6d;
  --home-line: rgba(23, 23, 23, 0.08);
  --home-accent: #0f5c57;
}

html.dark {
  --home-bg: #161b22;
  --home-surface: rgba(22, 27, 34, 0.82);
  --home-ink: #f3f4f6;
  --home-muted: #9aa4b2;
  --home-line: rgba(243, 244, 246, 0.12);
  --home-accent: #54b7ad;
}

.homepage-eyebrow {
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-size: 0.75rem;
  color: var(--home-muted);
}

.homepage-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.8fr);
  gap: 2rem;
  padding: 2rem 0 4rem;
}

.homepage-hero-visual {
  position: relative;
  min-height: 420px;
  overflow: hidden;
  border-radius: 1.5rem;
  background: linear-gradient(180deg, rgba(15, 92, 87, 0.12), rgba(23, 23, 23, 0.04));
}

.homepage-hero-image {
  object-fit: cover;
}

.homepage-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.homepage-chip {
  border: 1px solid var(--home-line);
  border-radius: 999px;
  padding: 0.4rem 0.8rem;
}

.homepage-post-card {
  border: 1px solid var(--home-line);
  border-radius: 1.25rem;
  background: var(--home-surface);
}

@media (max-width: 768px) {
  .homepage-hero {
    grid-template-columns: 1fr;
  }

  .homepage-feed-row {
    display: block;
  }
}
```

```js
// pages/_app.js
import '@/styles/homepage.css'
```

```svg
<!-- public/images/home/hero-panel.svg -->
<svg width="1200" height="900" viewBox="0 0 1200 900" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="900" fill="#F7F6F2"/>
  <circle cx="870" cy="220" r="220" fill="#0F5C57" fill-opacity="0.18"/>
  <circle cx="980" cy="640" r="180" fill="#171717" fill-opacity="0.08"/>
  <path d="M120 680C260 540 410 470 610 470C790 470 940 540 1080 680" stroke="#171717" stroke-opacity="0.2" stroke-width="2"/>
  <path d="M120 620C270 500 430 440 610 440C810 440 960 500 1080 620" stroke="#0F5C57" stroke-opacity="0.35" stroke-width="2"/>
</svg>
```

- [ ] **Step 3: Run targeted lint for the new homepage surface**

Run:

```bash
npm run lint -- --file pages/_app.js --file components/Home/SignatureHero.js --file components/Home/FeaturedPost.js --file components/Home/EditorialPostCard.js --file components/Home/EditorialFeed.js
```

Expected:

- PASS with no syntax/import errors in the newly added homepage components

- [ ] **Step 4: Commit**

```bash
git add pages/_app.js styles/homepage.css components/Home public/images/home/hero-panel.svg
git commit -m "feat: add homepage presentation primitives"
```

## Task 4: Integrate Homepage and Archive Data Flow

**Files:**

- Modify: `pages/index.js`
- Modify: `pages/page/[page].js`
- Modify: `components/Pagination.js`

- [ ] **Step 1: Replace the homepage feed wiring with homepage-specific view-model assembly**

```jsx
// pages/index.js
import Container from '@/components/Container'
import SignatureHero from '@/components/Home/SignatureHero'
import FeaturedPost from '@/components/Home/FeaturedPost'
import EditorialFeed from '@/components/Home/EditorialFeed'
import { getAllPosts } from '@/lib/notion'
import BLOG from '@/blog.config'
import { resolveHomepageConfig } from '@/lib/homepage/config.mjs'
import { buildHomepageContent } from '@/lib/homepage/selectHomepageContent.mjs'
import homepageConfig from '@/lib/homepage/site-config.mjs'

export async function getStaticProps({ locale = 'en' }) {
  const posts = await getAllPosts({ onlyPost: true })
  const config = resolveHomepageConfig(homepageConfig, locale)
  const homepage = buildHomepageContent(posts, config.featuredSlug, 6)
  const routeState = {
    validRoutes: [
      '/',
      '/search',
      ...(BLOG.pagesShow.newsletter ? ['/newsletter'] : []),
      ...(BLOG.pagesShow.notes ? ['/notes'] : []),
      ...(BLOG.pagesShow.projects ? ['/projects'] : [])
    ],
    validAnchors: ['#latest-writing']
  }

  return {
    props: {
      homepageConfig: config,
      featuredPost: homepage.featuredPost,
      feedPosts: homepage.feedPosts,
      showNext: homepage.remainingPosts.length > 0,
      routeState
    },
    revalidate: 1
  }
}

const HomePage = ({ homepageConfig, featuredPost, feedPosts, showNext, routeState }) => {
  return (
    <Container title={BLOG.title} description={BLOG.description}>
      <SignatureHero config={homepageConfig} routeState={routeState} />
      <FeaturedPost label={homepageConfig.featuredLabel} post={featuredPost} />
      <EditorialFeed
        title={{ label: homepageConfig.latestWritingLabel, archiveCtaLabel: homepageConfig.archiveCtaLabel }}
        posts={feedPosts}
        showNext={showNext}
      />
    </Container>
  )
}

export default HomePage
```

- [ ] **Step 2: Re-slice paginated archive pages from the homepage-consumed set**

```jsx
// pages/page/[page].js
import Container from '@/components/Container'
import BlogPost from '@/components/BlogPost'
import Pagination from '@/components/Pagination'
import { getAllPosts } from '@/lib/notion'
import BLOG from '@/blog.config'
import homepageConfig from '@/lib/homepage/site-config.mjs'
import { buildHomepageContent, sliceArchivePage } from '@/lib/homepage/selectHomepageContent.mjs'

const Page = ({ postsToShow, page, showNext }) => {
  return (
    <Container>
      {postsToShow.map((post) => <BlogPost key={post.id} post={post} />)}
      <Pagination page={page} showNext={showNext} />
    </Container>
  )
}

export async function getStaticProps(context) {
  const page = Number(context.params.page)
  const locale = context.locale || 'en'
  const posts = await getAllPosts({ onlyPost: true })
  const homepage = buildHomepageContent(posts, homepageConfig.locales[locale]?.featuredSlug || homepageConfig.locales[homepageConfig.defaultLocale].featuredSlug, 6)
  const archivePage = sliceArchivePage(homepage.remainingPosts, page, BLOG.postsPerPage)

  return {
    props: {
      page,
      postsToShow: archivePage.posts,
      showNext: archivePage.showNext
    },
    revalidate: 1
  }
}

export async function getStaticPaths() {
  const posts = await getAllPosts({ onlyPost: true })
  const homepage = buildHomepageContent(posts, homepageConfig.locales[homepageConfig.defaultLocale].featuredSlug, 6)
  const totalPages = Math.ceil(homepage.remainingPosts.length / BLOG.postsPerPage)

  return {
    paths: Array.from({ length: totalPages }, (_, index) => ({
      params: { page: String(index + 2) }
    })),
    fallback: true
  }
}

export default Page
```

```jsx
// components/Pagination.js
import { withBasePath } from '@/lib/homepage/config.mjs'

{currentPage !== 1 && (
  <Link
    scroll={false}
    href={
      currentPage - 1 === 1
        ? withBasePath(BLOG.path, '/')
        : withBasePath(BLOG.path, `/page/${currentPage - 1}`)
    }
  >
    <button rel='prev' className='block cursor-pointer'>
      <ChevronLeftIcon className='inline-block mb-1 h-5 w-5' /> {t.PAGINATION.PREV}
    </button>
  </Link>
)}
{showNext && (
  <Link href={withBasePath(BLOG.path, `/page/${currentPage + 1}`)} scroll={false}>
    <button rel='next' className='block cursor-pointer'>
      {t.PAGINATION.NEXT} <ChevronRightIcon className='inline-block mb-1 h-5 w-5' />
    </button>
  </Link>
)}
```

- [ ] **Step 3: Run the helper tests and a full production build**

Run:

```bash
node --test tests/homepage-config.test.mjs tests/homepage-selection.test.mjs
npm run build
```

Expected:

- Helper tests PASS
- If `next build` still fails on the known pre-existing `components/Post/TableOfContents.js` hook-order issue and no new homepage-specific errors appear, record it as a pre-existing blocker instead of attributing it to homepage work
- Any new homepage-specific build error is a task failure

- [ ] **Step 4: Commit**

```bash
git add pages/index.js pages/page/[page].js components/Pagination.js
git commit -m "feat: wire homepage and archive view models"
```

## Task 5: Header, Footer, and Homepage Shell Polish

**Files:**

- Modify: `components/NavBar/Header.js`
- Modify: `components/NavBar/Footer.js`
- Modify: `styles/homepage.css`

- [ ] **Step 1: Reduce header weight and align it to the new homepage contract**

```jsx
// components/NavBar/Header.js
import { withBasePath } from '@/lib/homepage/config.mjs'

const links = [
  { id: 0, name: t.NAV.INDEX, to: withBasePath(BLOG.path, '/'), show: true },
  { id: 1, name: t.NAV.NEWSLETTER, to: withBasePath(BLOG.path, '/newsletter'), show: BLOG.pagesShow.newsletter },
  { id: 2, name: t.NAV.NOTES, to: withBasePath(BLOG.path, '/notes'), show: BLOG.pagesShow.notes },
  { id: 3, name: t.NAV.PROJECTS, to: withBasePath(BLOG.path, '/projects'), show: BLOG.pagesShow.projects },
  { id: 4, name: t.NAV.SEARCH, to: withBasePath(BLOG.path, '/search'), show: true }
]

<div className='homepage-shell-header sticky-nav m-auto w-full flex flex-row justify-between items-center mb-2 md:mb-12 py-8 bg-opacity-60 max-w-4xl px-4'>
  <div className='homepage-shell-brand'>
    <Link href={withBasePath(BLOG.path, '/')} aria-label={BLOG.title}>
      <motion.div>
        <Logo className='h-6 fill-current' />
      </motion.div>
    </Link>
  </div>
  <NavBar />
</div>
```

- [ ] **Step 2: Simplify the footer into author links plus a short note**

```jsx
// components/NavBar/Footer.js
import homepageConfig from '@/lib/homepage/site-config.mjs'
import { resolveHomepageConfig, withBasePath } from '@/lib/homepage/config.mjs'

const footerNote = BLOG.description
const homepageCopy = resolveHomepageConfig(homepageConfig, locale)

<footer className='homepage-footer'>
  <div className='homepage-footer-top'>
    <nav className='homepage-footer-links'>
      <Link href={withBasePath(BLOG.path, '/search')}>{t.NAV.SEARCH}</Link>
      <Link href={withBasePath(BLOG.path, '/feed')}>RSS</Link>
      <a href={BLOG.socialLink.github}>GitHub</a>
      <a href={`mailto:${BLOG.email}`}>{t.NAV.CONTACT}</a>
    </nav>
  </div>
  <div className='homepage-footer-meta'>
    <p>© {from === y || !from ? y : `${from} - ${y}`} {BLOG.author}</p>
    <p>{homepageCopy.footerNote ?? footerNote}</p>
  </div>
</footer>
```

- [ ] **Step 3: Final homepage visual polish and verification**

Run:

```bash
npm run lint -- --file pages/index.js --file 'pages/page/[page].js' --file components/Pagination.js --file components/NavBar/Header.js --file components/NavBar/Footer.js --file components/Home/SectionHeading.js --file components/Home/StatusCard.js --file components/Home/EditorialPostCard.js
npm run build
./dev.sh >/tmp/homepage-ui.log 2>&1 &
sleep 8
curl -I http://127.0.0.1:3000/
```

Expected:

- Targeted lint PASS
- If production build still fails only on the known pre-existing `components/Post/TableOfContents.js` hook-order issue, treat that as a carried blocker, not a homepage regression
- Local dev server starts
- Homepage returns `HTTP/1.1 200 OK`

- [ ] **Step 4: Manual browser smoke**

Validate:

- Homepage shows one featured post and up to 6 feed posts
- Secondary CTA hides cleanly when config omits it
- Primary CTA falls back to `#latest-writing` if homepage config points at a missing route
- Featured slug fallback works through the real homepage route
- `/page/2` starts after the homepage-consumed set
- Homepage article, archive, header, and footer links still honor `BLOG.path` when it is set
- Desktop and mobile layouts both retain hierarchy
- Light/dark theme still works

- [ ] **Step 5: Commit**

```bash
git add components/NavBar/Header.js components/NavBar/Footer.js styles/homepage.css
git commit -m "feat: polish homepage shell and navigation"
```

## Spec Coverage Check

- Homepage information architecture: covered by Tasks 3, 4, and 5
- Locale-aware homepage config: covered by Task 1
- Featured + feed + archive handoff: covered by Task 2 and Task 4
- Homepage-only presentation components: covered by Task 3
- Vercel-friendly rendering constraints: preserved in Tasks 2, 4, and 5 through static-generation data flow and no new heavy runtime dependencies
- Mobile baseline and theme baseline: validated in Task 5

## Plan Self-Review

- Placeholder scan: no TODO/TBD placeholders remain
- Scope check: limited to homepage-first UI refresh plus archive handoff required by the approved spec
- Type consistency: homepage config, featured/feed helpers, and archive slicing use one view-model path instead of duplicating rules in page files

## Recommended Execution Order

1. Task 1
2. Task 2
3. Task 3
4. Task 4
5. Task 5

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-20-homepage-ui-refresh-plan.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
