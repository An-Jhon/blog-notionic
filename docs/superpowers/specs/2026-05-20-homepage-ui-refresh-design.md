# Homepage UI Refresh Design

Date: 2026-05-20
Project: blog-notionic
Scope: Homepage-first UI refresh with Notion content source preserved
Status: Approved design baseline, pending implementation plan

## Goal

Refresh the blog's UI so the homepage feels like a deliberate author site rather than a template blog, while keeping the existing Notion-driven content flow and keeping deployment simple on Vercel.

The homepage should balance two jobs:

1. Establish a strong personal identity quickly.
2. Move visitors naturally into reading articles.

This is a UI-focused redesign. It is explicitly not a backend or content-model refactor.

## Non-Goals

- Do not change the Notion data model in this phase.
- Do not migrate routing or framework architecture in this phase.
- Do not redesign the post renderer in this phase.
- Do not redesign search, newsletter, notes, or API routes in this phase.
- Do not introduce heavy visual technologies such as WebGL, canvas-driven hero scenes, or large client-only animation systems.

## Design Direction

The approved design direction is:

- Brand + content equally important.
- Restrained, rational base.
- Distinctive, sharper visual identity used selectively.

The intended impression is:

- First impression: this author has taste and point of view.
- Second impression: this is a serious writing site.
- Third impression: the content is worth reading.

## Homepage Information Architecture

The homepage will use a five-part vertical structure:

1. Header
2. Signature Hero
3. Featured Post
4. Editorial Feed
5. Footer

This keeps the page focused and prevents it from turning into a portal-style dashboard.

## Section Design

### 1. Header

Purpose:

- Give orientation without competing with the hero.

Structure:

- Left: author name or compact wordmark
- Right: primary navigation
- Far right: theme switch

Navigation should stay minimal:

- Articles
- Notes
- About
- Search

Route rule:

- The homepage refresh must not require new routes.
- Header items should only render when the corresponding route or content surface already exists in the current project and is intentionally enabled.
- If an item does not have a valid existing destination, it should be hidden rather than forcing route/content work in this phase.

Destination validity rule:

- For header navigation, a valid destination means an internal route that already exists in the project and is already controlled by the site's current visibility/config rules.
- Existing project config, not new homepage-only logic, is the source of truth for whether an optional destination is intentionally enabled.
- The homepage refresh must not introduce new enablement rules for existing sections just to satisfy the new design.

Design rules:

- Low vertical height
- Light visual weight
- No oversized borders, pills, or heavy backgrounds

### 2. Signature Hero

Purpose:

- Establish identity before the article list starts.

Desktop layout:

- Two-column layout with approximately 6:4 or 7:5 weight

Mobile layout:

- Single column
- Copy first
- Visual anchor second

Left column content:

- Eyebrow identity line
- Strong H1 statement
- Short intro paragraph
- Up to four status/topic chips
- Primary CTA: Read Articles
- Secondary CTA: About

CTA rule:

- CTA destinations must use existing routes or sections only.
- The redesign must not require creating a new About page or enabling a dormant page just to satisfy the hero.
- The primary CTA is required and must always resolve to a valid existing destination.
- The secondary CTA is optional in v1.
- If a configured secondary CTA target is not valid in the current project, the secondary CTA should be hidden rather than forcing new route work.
- A valid hero CTA destination means either an existing internal route or a homepage-local section anchor that already exists in the rendered page.

Right column content:

- A visual anchor that is memorable but restrained
- An abstract-led visual panel
- A portrait can appear only as a secondary asset inside that panel, not as the primary homepage motif
- Optional small status card layered into the visual block

The hero must not look like a resume cover. It should read like an author statement.

### 3. Featured Post

Purpose:

- Create a bridge between author identity and reading behavior.

Structure:

- Small label such as Featured or Start Here
- One highlighted article
- Title
- Short summary
- Metadata: date is required; tags are optional; reading time is optional

Metadata rule:

- The featured card must not require new content-model fields.
- Date should come from the existing article metadata flow.
- Tags may be shown when already available in the existing article metadata flow.
- Reading time is optional in v1 and should only be shown if it can be derived without introducing extra content-model work or expensive additional fetching.
- Summary should use the existing article summary field when available; if no summary is available, the card may render without a summary rather than synthesizing one.

Constraints:

- Only one featured item
- No carousel
- No auto-rotation

Content rule:

- The featured post is selected by a local configured slug.
- An eligible post means a published homepage article that already qualifies for the normal article list in the current content pipeline.
- If the configured slug resolves to a published post, that post is rendered in the featured slot and is removed from the editorial feed.
- If the configured slug is missing, invalid, unpublished, or otherwise unavailable, the latest eligible published post becomes the fallback featured post and is removed from the editorial feed.
- The homepage must never render the same article in both the featured slot and the editorial feed.
- If the site has fewer than 7 eligible posts total, the homepage should render one featured post and then as many remaining feed posts as exist, up to 6. It must not synthesize placeholders or pull in non-eligible content types to fill the count.

### 4. Editorial Feed

Purpose:

- Make the homepage article list feel curated rather than database-like.

Display strategy:

- First article: large card
- Second and third articles: medium cards
- Remaining homepage items: compact cards or structured list rows

Constraints:

- Show 6 feed posts on the homepage after featured-post exclusion
- Preserve a clear path to archive/pagination

This section should prioritize reading rhythm and hierarchy over uniformity.

Layout rule:

- The editorial feed is a single reading flow, not a masonry grid.
- On desktop, the second and third items may share a two-up row, but the overall feed still reads as one ordered editorial sequence.
- On mobile, all feed items collapse into a single column while preserving card hierarchy.
- The homepage should include a clear continuation link below the feed that hands off to the existing archive/pagination flow.
- The homepage should consume one featured post plus up to 6 feed posts from the canonical eligible post ordering.
- Page 2 and beyond should begin after that homepage-consumed set, preserving chronological/archive order for the remaining eligible posts and avoiding duplicate or skipped articles.
- Page 2 and beyond do not render a featured section.

### 5. Footer

Purpose:

- Provide closure and stable utility links.

Content:

- Email
- GitHub
- RSS
- Small site note or copyright line

Constraints:

- No oversized multi-column sitemap
- No dense utility clutter

## Visual System

### Brand Personality

Keywords:

- calm
- precise
- editorial
- sharp
- intentional

The site should not feel like:

- a SaaS landing page
- a generic indie blog template
- a visually noisy portfolio

### Color Strategy

Use:

- neutral background
- dark text
- one accent color

Base palette intent:

- background: soft warm-gray or paper-like off-white
- primary text: ink-like near-black
- secondary text: cool gray-blue or muted warm gray
- borders: very light neutral separators

Accent:

- preferred accent direction: deep teal green

Accent should be reserved for:

- CTA emphasis
- active/hover states
- small graphic markers
- local highlight lines

Accent should not be used for:

- full hero backgrounds
- large colorful sections
- rainbow-style gradients

### Typography Strategy

Use three typographic roles:

1. Display/headline
2. Reading text
3. Meta/supporting text

Rules:

- Headline typography must feel structurally different from body text.
- Body text must prioritize Chinese reading comfort.
- Meta text can lean slightly technical or monospace in tone.
- The design must not depend on too many font families.

### Layout Rules

- Keep overall page width within a readable content band.
- Give the hero more breathing room than the feed sections.
- Prefer spacing hierarchy over thick dividers.
- Left-align most content.
- Use card size variation to create rhythm.
- Avoid mixed-grid or masonry behavior for the homepage feed.

### Card Rules

- Do not keep all article cards at the same hierarchy.
- Use very light shadows or no shadows.
- Rounded corners are allowed, but should not feel overly soft.
- Hover effects should be subtle: slight lift, border emphasis, restrained image motion.

### Motion Rules

Allowed:

- staggered entrance or soft reveal
- subtle hover motion
- restrained image scale on hover

Not allowed:

- large parallax
- heavy blur motion
- autoplay carousel behavior
- flashy scroll-bound spectacle

## Copy Slots

The homepage should use fixed slots instead of ad hoc text:

- Hero eyebrow
- Hero H1
- Hero intro
- Status chips
- Primary CTA
- Secondary CTA
- Featured label
- Featured post selector
- Latest Writing heading
- Footer note

For v1, these can be configured locally instead of being modeled in Notion.

The local homepage config should be a single source of truth and define these fields:

- `heroEyebrow`: required
- `heroTitle`: required
- `heroIntro`: required
- `heroChips`: required, 1 to 4 items
- `primaryCtaLabel`: required
- `primaryCtaHref`: required
- `secondaryCtaLabel`: optional
- `secondaryCtaHref`: optional
- `featuredSlug`: optional, with deterministic fallback behavior defined in this spec
- `featuredLabel`: optional, default allowed
- `latestWritingLabel`: optional, default allowed
- `footerNote`: optional
- `heroVisual`: required, defined locally and not sourced from Notion for v1

Config behavior:

- Copy fields should support the site's existing locale model rather than hardcoding one language path into the homepage refresh.
- The config should conceptually resolve by locale key using the site's existing locale identifiers.
- The default locale entry is required.
- If a non-default locale is missing a homepage config entry, it should fall back to the default locale entry rather than failing the page.
- `featuredLabel` and `latestWritingLabel` follow the same locale resolution rule as the rest of the copy fields.
- For v1, text fields are locale-keyed while the visual asset can be shared across locales unless a locale-specific override is intentionally added.
- `heroVisual` should be a local/static asset reference plus required alt text, not an open-ended runtime media source.

## Content and Data Strategy For v1

This phase keeps the content pipeline simple:

- Hero copy: local config
- Status chips: local config
- Featured post selection: local config via slug
- Latest writing: existing Notion article flow

Reason:

- UI iteration should not be blocked by CMS modeling work.
- This keeps deployment stable on Vercel.

## Component Plan

Existing components likely to be redesigned:

- `pages/index.js`
- `components/Hero/Home.js`
- `components/NavBar/Header.js`
- `components/NavBar/Footer.js`
- related style files

New homepage-oriented components likely to be added:

- `components/Home/SignatureHero`
- `components/Home/FeaturedPost`
- `components/Home/EditorialFeed`
- `components/Home/SectionHeading`
- `components/Home/StatusCard`

These should separate homepage presentation concerns from generic post rendering concerns.

Homepage-specific post cards should live in homepage-scoped components rather than expanding the shared `components/BlogPost.js` into a homepage-only design surface.

## v1 Implementation Scope

### P0

- Header visual refinement
- Homepage hero redesign
- Featured post section
- Article feed hierarchy redesign
- Footer refinement
- Global homepage-aligned spacing/color/typography baseline
- Homepage mobile baseline is part of P0, not a later phase
- Homepage dark/light theme baseline is part of P0, not a later phase

## Explicitly Out Of Scope For v1

- Notion schema changes
- routing changes
- search logic changes
- newsletter/notes data behavior changes
- article renderer changes
- single-post page redesign
- newsletter/notes page redesign
- search page redesign
- comments/RSS/API redesign
- deployment architecture changes

Future page redesign work can be scoped in separate specs later, but it is not part of this document.

## Vercel Constraints

The design must remain friendly to Vercel deployment:

- keep the homepage in the existing static-generation/ISR-style rendering path rather than moving article loading to client-side fetching
- avoid heavy client-only rendering dependencies
- avoid excessive animation payload
- use optimized, cacheable assets
- keep hero media local/static or otherwise fully deterministic at build/render time
- avoid hero treatments that cause poor first-load performance
- do not introduce new dependency classes such as canvas engines, WebGL renderers, or large motion/layout frameworks for the homepage

## Success Criteria

The redesign is successful when:

1. The root homepage route renders successfully with live Notion content.
2. The homepage renders exactly one featured post and 6 feed posts, with no duplicated article between the two sections.
3. If the configured featured slug is invalid or unavailable, the latest eligible published post is used automatically as the featured fallback.
4. The hero renders the required primary CTA and all required config-driven copy slots without falling back to ad hoc inline one-offs.
5. Desktop and mobile homepage layouts both render as intentional, non-broken compositions, with mobile support treated as part of the initial delivery.
6. The homepage feed preserves visible hierarchy across large, medium, and compact treatments while remaining a single ordered reading flow.
7. The homepage respects existing route availability, hiding invalid optional navigation or CTA destinations instead of forcing new route work.
8. Archive/pagination continues from the homepage-consumed set without duplicate or silently skipped eligible posts.
9. The implementation remains straightforward to deploy on Vercel without adding heavy client-only rendering or visually expensive hero technology.

## Risks

### Risk: Over-designing the hero

If the hero becomes too expressive, the page may stop serving reading.

Mitigation:

- keep the hero visually strong but content-light
- push article discovery immediately below it

### Risk: Template drift during implementation

If component work happens piecemeal without hierarchy rules, the result may regress into a standard card grid.

Mitigation:

- enforce the featured + tiered feed structure
- keep section-level hierarchy explicit

### Risk: Scope expansion into architecture work

UI changes can accidentally trigger content-model or framework work.

Mitigation:

- keep v1 config local where possible
- do not move content plumbing in this phase

## Testing Strategy

Design validation:

- desktop homepage review
- mobile homepage review
- dark/light theme sanity check
- rhythm check across hero, featured, and feed

Functional validation:

- homepage loads with live Notion content
- featured slug fallback behavior works deterministically
- featured article is excluded from the feed
- homepage behavior degrades cleanly when fewer than 7 eligible posts exist
- invalid optional CTA or nav destinations are hidden instead of breaking or forcing new routes
- optional secondary CTA hides cleanly when not configured or not valid
- navigation still works
- no regressions in article links
- archive/pagination handoff still works and uses the existing archive behavior after the homepage
- locale-aware homepage copy still resolves through the site's existing locale model

Performance validation:

- check homepage payload and image behavior
- ensure no obvious degradation to Vercel-friendly rendering characteristics

## Open Decisions For The Implementation Plan

These are implementation choices, not design blockers:

- exact font pairing
- exact accent color values
- exact local config file shape and placement
- exact responsive breakpoints used to switch feed card treatments

## Recommended Next Step

Write an implementation plan for a homepage-first UI refresh that preserves the current Notion content pipeline and targets a Vercel-friendly deployment profile.
