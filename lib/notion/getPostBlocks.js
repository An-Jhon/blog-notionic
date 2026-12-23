import { repairLinkPreviews } from './linkPreviews.mjs'
import BLOG from '@/blog.config'
import NotionClient from './client.mjs'
import { notionCache } from './cache'

export async function getPostBlocks(id) {
  const map = await notionCache.remember(`block-${id}`, () => loadBlocks(id))
  return repairLinkPreviews(map)
}

async function loadBlocks(id) {
  const authToken = BLOG.notionAccessToken || null
  const api = new NotionClient({ authToken })
  const pageBlock = await api.getPage(id)
  if (BLOG.previewImagesEnabled) {
    const { getPreviewImageMap } = await import('./previewImages')
    const previewImageMap = await getPreviewImageMap(pageBlock)
    pageBlock.preview_images = previewImageMap
  }
  return pageBlock
}
