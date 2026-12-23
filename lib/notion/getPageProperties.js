import { getTextContent, getDateValue, defaultMapImageUrl } from 'notion-utils'
import NotionClient from './client.mjs'
import BLOG from '@/blog.config'
import { notionCache } from './cache'
import getRecordValue from './getRecordValue'

async function getPageProperties(id, block, schema, authToken) {
  const cacheKey = `properties-${id}`
  const cachedData = notionCache.get(cacheKey)
  
  if (cachedData) {
    return cachedData
  }

  const api = new NotionClient({ authToken })
  const blockValue = getRecordValue(block?.[id])
  const rawProperties = Object.entries(blockValue?.properties || [])
  const excludeProperties = ['date', 'select', 'multi_select', 'person']
  const properties = {}
  for (let i = 0; i < rawProperties.length; i++) {
    const [key, val] = rawProperties[i]
    properties.id = id
    if (schema[key]?.type && !excludeProperties.includes(schema[key].type)) {
      properties[schema[key].name] = getTextContent(val)
    } else {
      switch (schema[key]?.type) {
        case 'date': {
          const dateProperty = getDateValue(val)
          delete dateProperty.type
          properties[schema[key].name] = dateProperty
          break
        }
        case 'select':
        case 'multi_select': {
          const selects = getTextContent(val)
          if (selects[0]?.length) {
            properties[schema[key].name] = selects.split(',')
          }
          break
        }
        case 'person': {
          const rawUsers = val.flat()
          const users = []
          for (let i = 0; i < rawUsers.length; i++) {
            if (rawUsers[i][0][1]) {
              const userId = rawUsers[i][0]
              const res = await api.getUsers(userId)
              const resValue =
                res?.recordMapWithRoles?.notion_user?.[userId[1]]?.value
              const user = {
                id: resValue?.id,
                first_name: resValue?.given_name,
                last_name: resValue?.family_name,
                profile_photo: resValue?.profile_photo
              }
              users.push(user)
            }
          }
          properties[schema[key].name] = users
          break
        }
        default:
          break
      }
    }
  }

  // 从Block获取封面图;优先取PageCover，否则取内容图片
  function getPostCover(id, block) {
    const blockValue = getRecordValue(block[id])
    const pageCover = blockValue?.format?.page_cover
    if (pageCover && pageCover.startsWith('/')) {
      return 'https://www.notion.so' + pageCover
    } else if (pageCover && pageCover.startsWith('http')) {
      return defaultMapImageUrl(pageCover, blockValue)
    } else {
      return BLOG?.defaultCover
    }
  }

  properties.page_cover = getPostCover(id, block)
  delete properties.content
  
  // Cache the results for 1 hour
  notionCache.set(cacheKey, properties, 3600)
  return properties
}

export { getPageProperties as default }
