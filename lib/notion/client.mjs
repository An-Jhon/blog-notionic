import { NotionAPI } from 'notion-client'

export default class NotionClient extends NotionAPI {
  fetch({ gotOptions, ...options }) {
    return super.fetch({
      ...options,
      gotOptions: {
        // Notion uses POST for reads. Respect Retry-After on rate-limited reads.
        retry: {
          methods: ['POST'],
          statusCodes: [429],
          limit: 3,
          maxRetryAfter: 15000
        },
        ...gotOptions,
        headers: {
          'user-agent': 'notionic/3.0 (+https://github.com/An-Jhon/blog-notionic)',
          ...gotOptions?.headers
        }
      }
    })
  }
}
