import BLOG from '@/blog.config'
import { NotionAPI } from 'notion-client'
import { getPreviewImageMap } from './previewImages'

export async function getPostBlocks(id) {
  const authToken = BLOG.notionAccessToken || null
  const api = new NotionAPI({ 
    authToken,
    timeoutMs: 60000, // 设置60秒超时
    retryCount: 3, // 设置重试次数
    retryDelay: 1000 // 重试间隔1秒
  })
  const pageBlock = await api.getPage(id)
  if (BLOG.previewImagesEnabled) {
    const previewImageMap = await getPreviewImageMap(pageBlock)
    pageBlock.preview_images = previewImageMap
  }
  return pageBlock
}
