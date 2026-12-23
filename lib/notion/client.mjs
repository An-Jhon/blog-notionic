import { NotionAPI } from 'notion-client'

export default class NotionClient extends NotionAPI {
  fetch({ gotOptions, ...options }) {
    return super.fetch({
      ...options,
      gotOptions: {
        ...gotOptions,
        headers: {
          'user-agent': 'notionic/3.0 (+https://github.com/An-Jhon/blog-notionic)',
          ...gotOptions?.headers
        }
      }
    })
  }
}
