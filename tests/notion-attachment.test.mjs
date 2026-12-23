import test from 'node:test'
import assert from 'node:assert/strict'
import { repairLinkPreviews } from '../lib/notion/linkPreviews.mjs'
import { mapAttachment, mapNotionImage } from '../lib/notion/mapAttachment.mjs'

test('Notion attachments retain their encoded filename and space ID inside the image URL', () => {
  const source = new URL('attachment:file-id:截图 1.png?spaceId=space-id').href
  const image = new URL(mapAttachment(source, { id: 'image-id' }))
  assert.equal(image.origin, 'https://www.notion.so')
  assert.equal(decodeURIComponent(image.pathname), '/image/' + source)
  assert.equal(image.searchParams.get('table'), 'block')
  assert.equal(image.searchParams.get('id'), 'image-id')
})

test('both legacy Notion storage formats use the block image endpoint', () => {
  for (const base of [
    'https://prod-files-secure.s3.us-west-2.amazonaws.com/space',
    'https://s3-us-west-2.amazonaws.com/secure.notion-static.com'
  ]) {
    const source = base + '/file/name%20example.png'
    const mapped = new URL(
      mapNotionImage(source + '?spaceId=space', { id: 'id' })
    )
    assert.equal(mapped.origin, 'https://www.notion.so')
    assert.equal(decodeURIComponent(mapped.pathname), '/image/' + source)
    assert.equal(mapped.searchParams.get('id'), 'id')
  }
})

test('external images keep original parameters and data URIs remain intact', () => {
  const source = 'https://cdn.example.org/picture.jpg?size=large'
  const block = { type: 'image', properties: { source: [[source]] } }
  assert.equal(mapNotionImage(source + '&spaceId=space', block), source)
  assert.equal(
    mapNotionImage('data:image/png;base64,abc', block),
    'data:image/png;base64,abc'
  )
})

test('link preview repairs retain the destination and avoid empty image tags', () => {
  const href = 'https://example.com/'
  const meta = {
    href,
    icon_url: 'https://i2.hdslb.com/bfs/archive/cover.jpg@100w.png@57w.png'
  }
  const title = [
    ['‣', [['lm', { href, title: 'Example' }]]],
    ['‣', [['lm', meta]]]
  ]
  const map = { block: { id: { value: { value: { properties: { title } } } } } }
  repairLinkPreviews(map)
  assert.deepEqual(title[0], ['Example', [['a', href]]])
  assert.equal(
    meta.icon_url,
    'https://i2.hdslb.com/bfs/archive/cover.jpg@100w.png'
  )
  assert.equal(meta.href, href)
})
