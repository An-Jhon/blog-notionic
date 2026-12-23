// Some link mentions still point to image endpoints retired by the publisher.
const replacements = new Map([
  [
    'https://www.mongodb.com/zh-cn/docs/assets/favicon.ico',
    'https://www.mongodb.com/docs/_next/static/images/favicon.ico'
  ],
  [
    'https://www.mongodb.com/zh-cn/docs/assets/meta_generic.png',
    'https://www.mongodb.com/docs/icons/icon-512x512.png'
  ],
  [
    'https://www.cursor.com/cn/opengraph-image.png',
    'https://ptht05hbb1ssoooe.public.blob.vercel-storage.com/assets/og/opengraph-default.png'
  ]
])

function previewImage(src) {
  if (!src) return src
  if (
    src.startsWith('https://anaconda-29683c67.mintlify.app/_next/image?') &&
    new URL(src).searchParams
      .get('url')
      ?.startsWith('/api/og?division=Documentation&title=Installing+Miniconda&')
  ) {
    return 'https://anaconda-29683c67.mintlify.site/docs/_mintlify/api/og/v2?division=Start+here&title=Find+your+install+guide&theme=ea64f1e12ef5bcdcbbab6608&signature=6eae10bc539e63aebdfebf04b22be6347b21ffb102d1be80973c1be4533e3973'
  }
  if (src.startsWith('https://docs.cline.bot/~gitbook/image?')) {
    const original = new URL(src).searchParams.get('url')
    if (/^https:\/\/[\w-]+-files\.gitbook\.io\//.test(original)) return original
  }
  if (/^https:\/\/i\d+\.hdslb\.com\/bfs\/archive\/[^?]+@[^?]+@/.test(src)) {
    return src.slice(0, src.lastIndexOf('@'))
  }
  return replacements.get(src.split('?')[0]) ?? src
}

// Apply to the freshly read record map, leaving the on-disk Notion cache intact.
export function repairLinkPreviews(map) {
  for (const item of Object.values(map.block)) {
    const block = item.value?.value ?? item.value
    const title = block?.properties?.title
    if (!Array.isArray(title)) continue
    for (const part of title) {
      const decorators = part?.[1]
      if (!Array.isArray(decorators)) continue
      for (const [index, decorator] of decorators.entries()) {
        if (!Array.isArray(decorator)) continue
        const [type, meta] = decorator
        if (type !== 'lm' || !/^https?:\/\//i.test(meta?.href)) continue
        // react-notion-x always emits three img tags, even for a bare URL.
        if (!meta.icon_url && !meta.thumbnail_url) {
          decorators[index] = ['a', meta.href]
          part[0] = meta.title || meta.href
          continue
        }
        if (meta.icon_url) meta.icon_url = previewImage(meta.icon_url)
        if (meta.thumbnail_url)
          meta.thumbnail_url = previewImage(meta.thumbnail_url)
      }
    }
  }
  return map
}
