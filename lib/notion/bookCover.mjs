import { createHash } from 'node:crypto'

// The attachment URL changes when a book gets a new cover in Notion.
export function bookCoverKey(image) {
  return createHash('sha256').update(image).digest('hex').slice(0, 20)
}

export function withThumbnail(item, covers) {
  if (!item.image) return item
  const key = bookCoverKey(item.image)
  return covers.has(key)
    ? { ...item, image: `/book-covers/${key}.webp` }
    : item
}
