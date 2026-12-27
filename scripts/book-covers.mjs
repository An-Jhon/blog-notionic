// Run after opening /interests locally to refresh the static shelf thumbnails.
import fs from 'node:fs/promises'
import sharp from 'sharp'
import { bookCoverKey } from '../lib/notion/bookCover.mjs'

const dir = 'public/book-covers'
const cache = '.notion-cache'
const collection = '9fb768a3-c280-4744-b9be-3962f4d071df'
const files = (await fs.readdir(cache)).filter((name) =>
  name.startsWith(`gallery-${collection}-`)
)
const galleries = await Promise.all(
  files.map(async (name) =>
    JSON.parse(await fs.readFile(cache + '/' + name, 'utf8'))
  )
)
const books = galleries.sort((a, b) => b.timestamp - a.timestamp)[0]?.value
if (!books?.length) throw new Error('Open the bookshelf locally first')
await fs.mkdir(dir, { recursive: true })
const keys = []
async function worker() {
  while (books.length) {
    const { image, id, name } = books.shift()
    if (!image?.startsWith('https://www.notion.so/image/')) continue
    const key = bookCoverKey(image)
    const path = dir + '/' + key + '.webp'
    try {
      if (!(await fs.stat(path).catch(() => null))?.size) {
        const response = await fetch(image, {
          headers: {
            'user-agent':
              'notionic/3.0 (+https://github.com/An-Jhon/blog-notionic)'
          },
          signal: AbortSignal.timeout(20000)
        })
        if (!response.ok) throw new Error('HTTP ' + response.status)
        const input = Buffer.from(await response.arrayBuffer())
        const buffer = await sharp(input)
          .rotate()
          .resize(128, 192, { fit: 'cover' })
          .webp({ quality: 84 })
          .toBuffer()
        await fs.writeFile(path, buffer)
      }
      keys.push(key)
    } catch (error) {
      console.warn(name, id, error.message)
      process.exitCode = 1
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker))
await fs.writeFile(
  'lib/notion/book-covers.json',
  JSON.stringify(keys.sort(), null, 2) + '\n'
)
console.log('Covers:', keys.length)
