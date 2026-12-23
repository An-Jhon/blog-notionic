/**
 * Detect whether the configured language is CJK so layout spacing can adapt.
 * Exposed as CommonJS for Tailwind config loading, while preserving a default
 * export shape for app imports.
 */
const BLOG = require('../blog.config')

function CJK() {
  const lang = String(BLOG.lang || '').toLowerCase()
  const cjkLangs = ['zh', 'zh-cn', 'zh-tw', 'zh-hk', 'ko', 'ja']

  return cjkLangs.some((value) => lang.includes(value))
    ? 'cjk-compact-spacing'
    : ''
}

module.exports = CJK
module.exports.default = CJK
