import { createHash } from 'node:crypto'
import { journalParagraphs } from '@/lib/journal.mjs'
import { notionCache } from './cache'
import NotionClient from './client.mjs'
import getRecordValue from './getRecordValue'

export async function getJournalNotes(posts) {
  if (!posts.length) return []
  const ids = posts.map((post) => post.id)
  const key = createHash('sha256').update(ids.join(',')).digest('hex')
  // Load the short entries in two batches instead of one page per request.
  const bodies = await notionCache.remember(
    `journal-bodies-${key}`,
    async () => {
      const api = new NotionClient()
      async function readBlocks(keys) {
        const { recordMap } = await api.getBlocks(keys)
        return (id) => getRecordValue(recordMap.block[id])
      }
      const page = await readBlocks(ids)
      const children = ids.map((id) => page(id).content || [])
      const block = await readBlocks(children.flat())
      return children.map((keys) => journalParagraphs(keys.map(block)))
    }
  )
  return posts.map((post, i) => ({ ...post, paragraphs: bodies[i] }))
}
