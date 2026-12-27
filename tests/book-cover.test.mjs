import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { bookCoverKey, withThumbnail } from '../lib/notion/bookCover.mjs'

test('a replacement attachment immediately falls back to its own Notion URL', () => {
  const item = { id: 'book', image: 'https://www.notion.so/image/first' }
  const key = bookCoverKey(item.image)
  const keys = new Set([key])
  assert.equal(withThumbnail(item, keys).image, `/book-covers/${key}.webp`)
  const updated = { ...item, image: 'https://www.notion.so/image/new' }
  assert.equal(withThumbnail(updated, keys), updated)
  assert.equal(withThumbnail({ image: '' }, keys).image, '')
})

test('every indexed cover is available locally as WebP', async () => {
  const keys = JSON.parse(await readFile('lib/notion/book-covers.json', 'utf8'))
  assert.ok(keys.length)
  for (const key of keys) {
    const bytes = await readFile(`public/book-covers/${key}.webp`)
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  }
})
