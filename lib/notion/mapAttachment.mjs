// react-notion-x passes a serialized attachment URI, including spaceId.
// Use the image block's ID, even when it lives inside a synced block.
export function mapAttachment(source, block) {
  const url = new URL(
    'https://www.notion.so/image/' + encodeURIComponent(source)
  )
  url.searchParams.set('table', 'block')
  url.searchParams.set('id', block.id)
  url.searchParams.set('cache', 'v2')
  return url.href
}

export function mapNotionImage(url, block) {
  if (!url) return ''
  if (url.startsWith('http://upload-images.jianshu.io/'))
    return url.replace('http:', 'https:')
  if (url.startsWith('attachment:')) return mapAttachment(url, block)
  if (url.startsWith('/')) return 'https://www.notion.so' + url
  if (!url.startsWith('https://')) return url

  // react-notion-x adds spaceId even to third-party and signed URLs.
  // Prefer the original source when it refers to the same image.
  const original = block?.properties?.source?.[0]?.[0]
  const source =
    block?.type === 'image' &&
    original?.startsWith('https://') &&
    original.split('?')[0] === url.split('?')[0]
      ? original
      : url
  if (
    block?.id &&
    /^https:\/\/(?:prod-files-secure\.s3\.us-west-2\.amazonaws\.com\/|s3[.-]us-west-2\.amazonaws\.com\/secure\.notion-static\.com\/|secure\.notion-static\.com\/)/.test(
      source
    )
  ) {
    return mapAttachment(source.split('?')[0], block)
  }
  if (
    source ===
    'https://cdn.jsdelivr.net/gh/An-Jhon/image_bed/202403051027963.png'
  ) {
    return 'https://raw.githubusercontent.com/An-Jhon/image_bed/HEAD/202403051027963.png'
  }
  return source
}
