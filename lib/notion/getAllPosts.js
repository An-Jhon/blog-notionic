import BLOG from '@/blog.config'
import NotionClient from './client.mjs'
import { idToUuid } from 'notion-utils'
import dayjs from '@/lib/day'
import getPageProperties from './getPageProperties'
import filterPublishedPosts from './filterPublishedPosts'
import { notionCache } from './cache'
import { requireNotionPageId } from './env'
import getRecordValue from './getRecordValue'

/**
 * @param {{ onlyNewsletter: boolean }} - false: all types / true: newsletter only
 * @param {{ onlyPost: boolean }} - false: all types / true: post only
 * @param {{ onlyHidden: boolean }} - false: all types / true: hidden only
 */
export async function getAllPosts({
  onlyNewsletter = false,
  onlyPost = false,
  onlyHidden = false
}) {
  const id = requireNotionPageId()
  const posts = await notionCache.remember(`index-${id}`, () => loadIndex(id))
  return filterPublishedPosts({ posts, onlyNewsletter, onlyPost, onlyHidden })
}

async function loadIndex(id) {
  const authToken = BLOG.notionAccessToken || null
  const api = new NotionClient({ authToken })
  const response = await api.getPageRaw(id)
  const recordMap = response.recordMap

  id = idToUuid(id)
  const collection = getRecordValue(
    Object.values(recordMap.collection || {})[0]
  )
  const block = recordMap.block
  const schema = collection?.schema

  const rawMetadata = getRecordValue(block[id])

  // Check Type
  if (
    rawMetadata?.type !== 'collection_view_page' &&
    rawMetadata?.type !== 'collection_view'
  ) {
    throw new Error('Invalid Notion database response')
  } else {
    const pageSet = new Set()
    const collectionId =
      rawMetadata.collection_id || Object.keys(recordMap.collection || {})[0]
    const viewIds =
      rawMetadata.view_ids || Object.keys(recordMap.collection_view || {})

    const results = await Promise.all(
      viewIds.map((viewId) => {
        const view = getRecordValue(recordMap.collection_view?.[viewId])
        return (
          view &&
          api.getCollectionData(collectionId, viewId, view, { limit: 9999 })
        )
      })
    )
    for (const result of results) {
      const blockIds =
        result?.result?.reducerResults?.collection_group_results?.blockIds || []

      blockIds.forEach((pageId) => pageSet.add(pageId))

      if (result?.recordMap?.block) {
        Object.assign(block, result.recordMap.block)
      }
    }

    // Construct Data
    const pageIds = [...pageSet]
    const data = []
    for (let i = 0; i < pageIds.length; i++) {
      const id = pageIds[i]
      const properties = (await getPageProperties(id, block, schema)) || null

      // Add fullwidth to properties
      const blockValue = getRecordValue(block[id])
      properties.fullWidth = blockValue?.format?.page_full_width ?? false
      // Convert date (with timezone) to unix milliseconds timestamp
      properties.date = (
        properties.date?.start_date
          ? dayjs.tz(properties.date?.start_date)
          : dayjs(blockValue?.created_time)
      ).valueOf()

      data.push(properties)
    }

    if (BLOG.sortByDate) data.sort((a, b) => b.date - a.date)
    return data.filter((post) => post.status?.[0] === 'Published')
  }
}
