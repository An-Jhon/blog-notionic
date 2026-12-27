const BLOG = require('./blog.config')

module.exports = {
  siteUrl: BLOG.link,
  generateRobotsTxt: true,
  generateIndexSitemap: false,
  // On-demand articles are absent from the prerender manifest.
  additionalPaths: async (config) => {
    const { pageProps } = require('./.next/server/pages/zh/search.json')
    return Promise.all(pageProps.posts.map(({ slug }) =>
      config.transform(config, `${BLOG.path}/${encodeURIComponent(slug)}`)
    ))
  },
  sitemapSize: 7000
  // ...other options
  // https://github.com/iamvishnusankar/next-sitemap#configuration-options
}
