/**
 * 检测当前语言环境是否为CJK，用于适配中日韩文字的页面样式
 * @returns {string} 如果是CJK环境，返回'cjk-compact-spacing'，否则返回空字符串
 */
const CJK = () => {
  // 为了确保SSR和CSR一致，我们使用配置中的语言设置，而不是浏览器设置
  const BLOG = require('../blog.config')
  const lang = BLOG.lang.toLowerCase()
  
  const cjkLangs = ['zh', 'zh-cn', 'zh-tw', 'zh-hk', 'ko', 'ja']
  
  return cjkLangs.some(l => lang.includes(l)) 
    ? 'cjk-compact-spacing' 
    : ''
}

export default CJK
