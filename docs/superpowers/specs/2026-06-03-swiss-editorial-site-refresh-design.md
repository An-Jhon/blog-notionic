# Swiss Editorial Site Refresh Design

Date: 2026-06-03
Project: blog-notionic
Scope: Whole-site visual refresh with homepage-first restructuring
Status: Approved for implementation

## Goal

Redesign the current blog into a calmer, sharper author site that feels like the work of a builder-writer rather than a template-driven Notion blog. The first impression should feel like a portfolio-quality personal site, while the reading experience should remain the center of gravity.

## Non-Goals

- Do not change the Notion content source or data model.
- Do not add new routes that require new content types.
- Do not rebuild the post renderer architecture.
- Do not introduce heavy client-only visuals such as WebGL or canvas scenes.
- Do not turn the site into a gallery-style portfolio where articles become secondary.

## Approved Direction

- Brand mode: works-like-a-portfolio, reads-like-an-author site
- Tone: calm, precise, modern, deliberate
- Visual energy: restrained overall with one clear homepage memory point
- Typography: rational sans-serif
- Color system: cool modern neutrals with one cyan-blue accent
- Homepage structure: light restructure, not a full portal rewrite

## Information Architecture

### Global

- Header
- Homepage
- Post pages
- Search page
- Pagination/archive pages
- Footer

### Homepage

1. Signature hero
2. Featured article
3. Latest writing feed
4. Footer

This keeps the page authored and directional. Visitors first learn who the site belongs to, then see what to read first, then continue into recent writing.

## Visual System

### Personality

- Cool modern
- Editorial, not corporate
- Minimal but not empty
- Strong hierarchy without decorative clutter

### Palette

- Background: soft near-white with cool undertone
- Surface: slightly elevated pale gray panels
- Primary text: near-black
- Secondary text: cool muted gray
- Accent: restrained cyan-blue used for links, active states, and selective emphasis

### Typography

- Use a rational sans-serif system across the site
- Headings carry the strongest identity through scale and spacing, not ornamental styling
- Meta information becomes quieter and more compact
- Long-form body text keeps readable rhythm and moderate width

### Motion

- Light fade/slide entrance only where it clarifies hierarchy
- Hover states rely on color, border, shadow, and subtle translation
- Respect reduced-motion preferences

## Homepage Design

### Signature Hero

The current hero is replaced. It should no longer be driven by portrait/avatar presentation.

Structure:

- Left column:
  - small role line
  - strong headline
  - one short description paragraph
  - two CTAs
- Right column:
  - abstract geometric visual composition
  - optional small status chip/card

Content posture:

- The owner is framed primarily as a creator / engineer who builds and publishes
- The hero should read like a statement of practice, not an about card

CTA rules:

- Primary CTA points to the article flow on the homepage
- Secondary CTA points to an existing high-value route such as search
- No CTA may require a new route

### Featured Article

- One article only
- Acts as the "start here" bridge between identity and reading
- Uses the current post metadata only
- Must be removed from the latest feed to avoid duplication

### Latest Writing

- Preserve the sense of freshness for repeat visitors
- Replace the current repetitive card rhythm with stronger editorial hierarchy
- The first latest item can be larger; remaining items should become progressively denser

## Header

- Simplify the current icon-heavy navbar feel
- Preserve existing valid routes only
- Reduce chrome and background weight
- Keep theme switch and locale switch, but visually subordinate them
- Mobile menu should feel cleaner and less utility-panel-like

## Footer

- Minimal author-site footer
- Email, GitHub, RSS, and short site note
- No bulky sitemap behavior

## Post Page Experience

- Reading experience becomes more deliberate and less template-like
- Post header spacing, metadata presentation, and content width should feel cleaner
- Side content such as table of contents should visually step back unless it is actively useful
- The post page should inherit the homepage visual system without turning into a landing page

## Search / Archive / Secondary Pages

- Bring search and listing pages into the same visual language
- Use the same palette, spacing, and typography hierarchy as the homepage
- Preserve existing functionality

## Implementation Boundaries

- Reuse current routes and existing config-driven visibility rules
- Extend homepage data preparation only as needed for featured + latest separation
- Keep implementation compatible with the current Next.js pages-router structure
- Prefer CSS and lightweight React structure over new dependencies

## Acceptance Criteria

- The homepage no longer uses the current avatar-first hero.
- The homepage opens with a creator/engineer-led statement and abstract visual device.
- A single featured article appears before the latest article feed.
- Latest posts remain easy to browse and are not duplicated with the featured article.
- Header, footer, post page, and search/list surfaces clearly belong to the same design system.
- Light and dark mode both work within the same visual language.
- The redesign preserves the existing content flow and can be reviewed locally through the current dev server.
