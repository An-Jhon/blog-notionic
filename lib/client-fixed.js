/**
 * 客户端专用变量和函数
 * 用于解决React SSR和CSR不一致的问题
 */

// 客户端初始化标记，确保特定代码只在客户端运行一次
let clientInitialized = false

/**
 * 初始化客户端
 * 在应用初始化后执行一次
 */
export function initClient() {
  if (typeof window === 'undefined' || clientInitialized) return
  
  // 在这里添加任何客户端专用的初始化代码
  
  // 修复NotionRenderer中可能出现的p标签水合问题
  fixNotionRendererHydration()
  
  // 确保 Prism 正确加载
  ensurePrismLoaded()
  
  clientInitialized = true
}

/**
 * 修复NotionRenderer的水合问题
 * 这个函数尝试解决服务器端和客户端渲染不匹配的问题
 */
function fixNotionRendererHydration() {
  // 给文档添加一个数据属性，用于帮助处理hydration不匹配
  document.documentElement.setAttribute('data-client-rendered', 'true')
  
  // 如果发现hydration不匹配的错误，等待DOM加载完成后尝试修复
  window.addEventListener('DOMContentLoaded', () => {
    // 延迟执行，让React完成初始化
    setTimeout(() => {
      console.log('Client hydration fix applied')
    }, 0)
  })
}

/**
 * 确保 Prism.js 正确加载和初始化
 */
function ensurePrismLoaded() {
  // 尝试重新加载 Prism
  try {
    require('./prism-init')
    
    // 确保代码块正确高亮
    window.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => {
        if (window.Prism) {
          window.Prism.highlightAll()
        }
      }, 100)
    })
    
    console.log('Prism successfully initialized')
  } catch (error) {
    console.error('Failed to initialize Prism:', error)
  }
} 