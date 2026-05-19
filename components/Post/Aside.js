import BLOG from '@/blog.config'
import { useEffect, useState } from 'react'
import Link from 'next/link'

import TableOfContents from '@/components/Post/TableOfContents'
import WechatPay from '@/components/Post/WechatPay'
import { ThumbUpIcon, ChevronLeftIcon } from '@heroicons/react/outline'

const Aside = ({ pageTitle, blockMap, frontMatter }) => {
  const [showPay, setShowPay] = useState(false)

  // 检查是否有目录节点
  const hasTableOfContents = () => {
    // 检查是否应该显示目录
    if (!blockMap) return false;
    
    try {
      let collectionId, page;
      if (pageTitle) {
        collectionId = Object.keys(blockMap.block)[0];
        page = blockMap.block[collectionId].value;
      } else {
        if (!blockMap.collection) return false;
        collectionId = Object.keys(blockMap.collection)[0];
        page = Object.values(blockMap.block).find(block => block.value.parent_id === collectionId)?.value;
      }
      
      // 如果无法获取页面信息，则不显示目录
      if (!page) return false;
      
      return true;
    } catch (error) {
      console.error('Error checking for table of contents:', error);
      return false;
    }
  }

  // 只有在有目录内容时才显示
  const shouldShowToc = hasTableOfContents();

  return (
    <>
      {/* 只在有目录内容且屏幕宽度够大时才显示目录组件 */}
      {shouldShowToc && (
        <div className="hidden xl:block">
          <TableOfContents
            blockMap={blockMap}
            pageTitle={pageTitle}
            frontMatter={frontMatter}
          />
        </div>
      )}
      
      {/* 打赏功能，与目录独立 */}
      {BLOG.showWeChatPay && (
        <div className="fixed bottom-10 right-10 z-10">
          <button
            onClick={() => setShowPay(prev => !prev)}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 shadow-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            <ThumbUpIcon className="w-5 h-5" />
          </button>
        </div>
      )}
      
      {/* 打赏弹窗 */}
      {showPay && <WechatPay />}
    </>
  )
}

export default Aside
