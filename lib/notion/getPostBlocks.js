import BLOG from '@/blog.config'
import { NotionAPI } from 'notion-client'
import { notionCache } from './cache'

export async function getPostBlocks(id) {
  const cacheKey = `block-${id}`
  const cachedData = notionCache.get(cacheKey)

  if (cachedData) {
    return cachedData
  }

  const authToken = BLOG.notionAccessToken || null
  const api = new NotionAPI({
    authToken,
    timeoutMs: 60000, // 设置60秒超时
    retryCount: 3, // 设置重试次数
    retryDelay: 1000 // 重试间隔1秒
  })
  const pageBlock = await api.getPage(id)
  if (BLOG.previewImagesEnabled) {
    const { getPreviewImageMap } = await import('./previewImages')
    const previewImageMap = await getPreviewImageMap(pageBlock)
    pageBlock.preview_images = previewImageMap
  }
  // Cache the results for 1 hour
  notionCache.set(cacheKey, pageBlock, 3600)
  return pageBlock
}
