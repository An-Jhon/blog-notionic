# Swiss Editorial Site Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the blog's public-facing UI into a homepage-first Swiss editorial system while preserving the current Notion-backed content flow and route structure.

**Architecture:** Keep the current Next.js pages-router app and content pipeline intact, but introduce a new site-wide visual system, a rebuilt homepage information hierarchy, and cleaner reading/listing surfaces. Homepage data loading adds featured/latest separation, while shared components carry the new visual language across navigation, feed cards, post pages, search, and footer.

**Tech Stack:** Next.js pages router, React 18, Tailwind CSS, existing Notion data helpers, existing theme/locale controls

---

### Task 1: Prepare Homepage Data And Layout Contracts

**Files:**
- Modify: `pages/index.js`
- Inspect: `blog.config.js`
- Reuse: `lib/notion/*`

- [ ] **Step 1: Update homepage props shape**

Define a homepage response that provides:

- `featuredPost`
- `latestPosts`
- `showNext`
- `page`
- existing `blockMap`

Selection rules:

- Choose one featured post from the eligible post list
- Exclude it from the latest feed
- Keep latest feed capped for homepage display

- [ ] **Step 2: Implement featured/latest selection in `pages/index.js`**

Use the existing post ordering. If there is no explicit feature config, use the newest eligible post as featured fallback.

- [ ] **Step 3: Keep hero block loading defensive**

Retain current defensive `hero?.id` handling and null-safe block loading.

- [ ] **Step 4: Verify homepage data logic locally**

Run:

```bash
npm run lint
```

Expected:

- No new lint errors caused by `pages/index.js`

### Task 2: Rebuild Shared Site Chrome And Visual System

**Files:**
- Modify: `styles/globals.css`
- Modify: `components/NavBar/Header.js`
- Modify: `components/NavBar/Footer.js`
- Modify: `components/Container.js`

- [ ] **Step 1: Introduce shared visual tokens in `styles/globals.css`**

Add CSS variables and reusable utility classes for:

- background/surface/text colors
- border tones
- accent color
- subtle shadows
- radial/gradient decorative treatment

- [ ] **Step 2: Refactor container and header surfaces**

Update container spacing and header wrapper behavior so the site feels lighter and more editorial, with reduced icon-button weight and cleaner sticky behavior.

- [ ] **Step 3: Redesign footer**

Replace the current footer treatment with a simpler author-site footer using existing contact/social information only.

- [ ] **Step 4: Verify shared chrome visually**

Run the local dev server and inspect:

- homepage header
- footer
- theme switching still visible and usable

### Task 3: Rebuild Homepage Hero, Featured Section, And Feed Cards

**Files:**
- Modify: `components/Hero/Home.js`
- Modify: `components/BlogPost.js`
- Modify: `pages/index.js`
- Create or modify small helper markup only if needed inside existing component structure

- [ ] **Step 1: Replace avatar-first hero with statement-first hero**

Hero must include:

- creator/engineer role line
- large headline
- concise description
- primary CTA to article flow
- secondary CTA to search or other existing route
- abstract visual device in place of the current portrait-dominant treatment

- [ ] **Step 2: Add featured article section to homepage**

Place a single featured article between hero and latest feed. It should use stronger editorial hierarchy than the feed cards.

- [ ] **Step 3: Redesign feed cards**

Replace the current full-bleed image-first repeating cards with a more editorial article-card system:

- clearer typography
- calmer surfaces
- better metadata rhythm
- mobile-safe spacing

- [ ] **Step 4: Verify homepage hierarchy**

Check that the page reads in this order:

1. author statement
2. featured article
3. latest writing

### Task 4: Bring Post, Search, And Listing Pages Into The Same System

**Files:**
- Modify: `layouts/layout.js`
- Modify: `pages/[slug].js`
- Inspect/modify as needed: `components/Post/*`
- Modify as needed: `pages/search.js`, `pages/page/[page].js`, `pages/tag/[tag].js`

- [ ] **Step 1: Refresh post-page frame**

Tighten page header spacing, body width rhythm, and surrounding surfaces so article pages inherit the new system without sacrificing readability.

- [ ] **Step 2: Reduce TOC and side-surface visual noise**

Keep the TOC useful, but visually subordinate it relative to the article body.

- [ ] **Step 3: Refresh list/search surfaces**

Bring search and paginated listing pages into the same spacing, color, and card rhythm as the homepage.

- [ ] **Step 4: Verify end-to-end navigation**

Manually test:

- home
- featured/latest article click-through
- post page
- search page
- pagination/list page

### Task 5: Final Verification And Local Review Handoff

**Files:**
- No additional source files required

- [ ] **Step 1: Run verification commands**

Run:

```bash
npm run lint
```

Expected:

- Lint passes or only pre-existing unrelated failures remain clearly identified

- [ ] **Step 2: Start local preview**

Run the repo-native launcher:

```bash
./dev.sh
```

Expected:

- Local site serves on `http://127.0.0.1:3000`

- [ ] **Step 3: Review critical pages in browser**

Confirm:

- homepage redesign renders
- light/dark themes both render
- navigation works
- post page styling matches the new system

- [ ] **Step 4: Handoff**

Provide the local URL and a concise summary of what changed, plus any remaining rough edges discovered during verification.
