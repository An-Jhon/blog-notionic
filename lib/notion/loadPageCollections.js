import coverKeys from './book-covers.json'
import { withThumbnail } from './bookCover.mjs'
import NotionClient from './client.mjs'
import getRecordValue from './getRecordValue'
import { notionCache } from './cache'
import { mapNotionImage } from './mapAttachment.mjs'

const covers = new Set(coverKeys)

const text = (parts) =>
  parts
    ?.map(([value]) => value)
    .join('')
    .trim() || ''
const link = (parts) => parts?.[0]?.[1]?.find(([type]) => type === 'a')?.[1]

function entry(row, fields, books) {
  const props = row.properties
  const name = text(props.title)
  const source = books ? link(props[fields.封面]) : row.format?.page_icon
  const href = books
    ? text(props[fields.豆瓣])
    : link(props.title) || text(props[fields.链接])
  return {
    id: row.id,
    name,
    href: /^https?:\/\//i.test(href) ? href : '/s/' + row.id.replace(/-/g, ''),
    description: text(props[fields[books ? '作者' : '描述']]),
    status: books ? text(props[fields.状态]) : '',
    image:
      source && /^(https:|attachment:|\/)/.test(source)
        ? mapNotionImage(source, row)
        : ''
  }
}

// The legacy client skips embedded views wrapped in value.value.
// Query the displayed view only and send just its visible entries to the page.
export async function loadPageCollections(map, post) {
  const page = getRecordValue(map.block[post.id])
  const api = new NotionClient()
  const galleries = {}
  await Promise.all(
    (page?.content || []).map(async (id) => {
      const block = getRecordValue(map.block[id])
      if (block?.type !== 'collection_view') return
      const viewId = block.view_ids[0]
      const view = getRecordValue(map.collection_view[viewId])
      const collectionId =
        block.collection_id || view?.format?.collection_pointer?.id
      const collection = getRecordValue(map.collection[collectionId])
      if (!collection || !view)
        throw new Error('Missing Notion collection metadata')
      const key = `gallery-${collectionId}-${viewId}-${view.version}`
      const items = await notionCache.remember(key, async () => {
        const { result, recordMap } = await api.getCollectionData(
          collectionId,
          viewId,
          view,
          { loadContentCover: false }
        )
        const ids = result.reducerResults.collection_group_results.blockIds
        const fields = Object.fromEntries(
          Object.entries(collection.schema).map(([key, field]) => [
            field.name,
            key
          ])
        )
        return ids
          .map((key) => getRecordValue(recordMap.block[key]))
          .filter((row) => row?.properties?.title)
          .map((row) => entry(row, fields, post.slug === 'books'))
      })
      galleries[id] = {
        title: text(collection.name),
        items:
          post.slug === 'books'
            ? items.map((item) => withThumbnail(item, covers))
            : items
      }
    })
  )
  return galleries
}
