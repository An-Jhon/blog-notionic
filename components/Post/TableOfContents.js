import { useState, useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { getPageTableOfContents } from 'notion-utils'
import Link from 'next/link'
import { MenuIcon, ArrowSmUpIcon } from '@heroicons/react/outline'
import BLOG from '@/blog.config'

// Add new function to handle synced block content
function getSyncedBlockContent(block, blockMap) {
  if (!block) return []
  
  // 处理同步块
  if (block.type === 'synced_block') {
    let syncSourceBlockId = null
    
    // 判断是否是同步块源
    const isSyncSource = !block.properties?.['&=d`}']
    
    if (isSyncSource) {
      // 如果是同步块源，直接用该块的内容
      syncSourceBlockId = block.id
    } else if (block.format?.copied_from_pointer?.id) {
      // 如果是同步块副本，获取源块ID
      syncSourceBlockId = block.format.copied_from_pointer.id
    }
    
    // 获取同步源块
    if (syncSourceBlockId) {
      const sourceBlock = blockMap.block[syncSourceBlockId]?.value
      
      if (sourceBlock) {
        // 处理源块及其内容块
        return [sourceBlock, ...getSyncedBlockContent(sourceBlock, blockMap)]
      }
    }
  }
  
  // 处理其他类型块及其子块
  if (block.content) {
    // 递归处理所有子块
    const childBlocks = block.content.map(contentId => {
      const contentBlock = blockMap.block[contentId]?.value
      return contentBlock ? [...getSyncedBlockContent(contentBlock, blockMap)] : []
    }).flat()
    
    return [block, ...childBlocks]
  }
  
  return [block]
}

export default function TableOfContents ({ blockMap, frontMatter, pageTitle }) {
  const [tocRef, setTocRef] = useState(null);
  const [showScrollElement, setShowScrollElement] = useState(false);
  const [activeId, setActiveId] = useState(''); 
  const observerRef = useRef(null);

  let collectionId, page;
  if (pageTitle) {
    collectionId = Object.keys(blockMap.block)[0];
    page = blockMap.block[collectionId].value;
  } else {
    collectionId = Object.keys(blockMap.collection)[0];
    page = Object.values(blockMap.block).find(block => block.value.parent_id === collectionId)?.value;
  }
  
  let nodes = getPageTableOfContents(page, blockMap);
  
  // Handle synced block content
  if (!nodes.length) {
    // 先尝试遍历整个blockMap查找标题块
    const allHeadings = []
    Object.values(blockMap.block).forEach(({ value }) => {
      if (value && (value.type === 'header' || value.type === 'sub_header' || value.type === 'sub_sub_header')) {
        allHeadings.push(value)
      }
    })
    
    if (allHeadings.length > 0) {
      // 如果找到了标题块，手动构建目录节点
      nodes = allHeadings.map(block => {
        let indentLevel = 0
        if (block.type === 'sub_header') indentLevel = 1
        if (block.type === 'sub_sub_header') indentLevel = 2
        
        return {
          id: block.id,
          text: block.properties?.title?.[0]?.[0] || '无标题',
          indentLevel,
          // 保存块的位置信息，用于排序
          position: block.position || 0,
          created_time: block.created_time
        }
      })
      
      // 改进排序逻辑，使用多种方法尝试确保正确顺序
      try {
        // 方法1: 尝试使用块的位置信息进行排序
        const pageBlockKeys = Object.keys(blockMap.block)
        // 创建映射表记录每个块ID在页面中的顺序
        const blockPositionMap = {}
        pageBlockKeys.forEach((id, index) => {
          blockPositionMap[id] = index
        })
        
        // 根据在页面中的位置排序目录项
        nodes.sort((a, b) => {
          return blockPositionMap[a.id] - blockPositionMap[b.id]
        })
      } catch (error) {
        console.warn('使用位置排序目录失败，尝试使用创建时间排序:', error)
        
        // 方法2: 尝试用创建时间排序
        try {
          nodes.sort((a, b) => {
            return new Date(a.created_time) - new Date(b.created_time)
          })
        } catch (err) {
          console.error('所有排序方法均失败:', err)
        }
      }
    } else {
      // 如果没有找到标题，尝试从同步块中获取
      const syncedContentBlocks = getSyncedBlockContent(page, blockMap);
      
      for (const syncedBlock of syncedContentBlocks) {
        nodes = getPageTableOfContents(syncedBlock, blockMap);
        if (nodes.length) {
          break;
        }
      }
    }
  }
  
  if (!nodes.length) return null;

  /**
   * @param {string} id - The ID of target heading block (could be in UUID format)
   */
  function scrollTo (id) {
    id = id.replaceAll('-', '');
    const target = document.querySelector(`.notion-block-${id}`);
    if (!target) return;
    // `65` is the height of expanded nav
    const top = document.documentElement.scrollTop + target.getBoundingClientRect().top - 65;
    document.documentElement.scrollTo({
      top,
      behavior: 'smooth'
    });
  }

  // 添加滚动监听，控制回到顶部按钮的显示
  useEffect(() => {
    const handleScroll = () => {
      if (window.pageYOffset > 400) {
        setShowScrollElement(true);
      } else {
        setShowScrollElement(false);
      }
    };
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // 监听滚动位置，高亮当前阅读的章节
  useEffect(() => {
    if (typeof window === 'undefined' || nodes.length === 0) return;

    if (observerRef.current) {
      observerRef.current.disconnect();
    }

    const headings = nodes.map(node => {
      const id = node.id.replaceAll('-', '');
      return document.querySelector(`.notion-block-${id}`);
    }).filter(Boolean);

    // 如果没有找到任何标题元素，直接返回
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      entries => {
        // 找出当前视口中所有可见的标题
        const visibleEntries = entries.filter(entry => entry.isIntersecting);
        
        // 如果没有可见标题，不更新高亮
        if (visibleEntries.length === 0) return;
        
        // 如果有多个可见标题，选择最靠上的一个（即最接近视口顶部的标题）
        if (visibleEntries.length > 1) {
          // 按照Y位置排序，选择最靠上的
          visibleEntries.sort((a, b) => {
            const rectA = a.boundingClientRect;
            const rectB = b.boundingClientRect;
            return rectA.top - rectB.top;
          });
        }
        
        // 提取ID并更新高亮状态
        const mostVisibleEntry = visibleEntries[0];
        const id = mostVisibleEntry.target.className.match(/notion-block-([a-zA-Z0-9]+)/)?.[1];
        if (id) {
          setActiveId(id);
          
          // 确保目录列表滚动到当前高亮项
          setTimeout(() => {
            scrollActiveItemIntoView(id);
          }, 100);
        }
      },
      { 
        rootMargin: '-80px 0px -80% 0px', // 调整检测区域，顶部减少以更好地反映当前阅读位置
        threshold: [0, 0.1, 0.5, 1] // 使用多个阈值可以更精确地确定可见性
      }
    );

    headings.forEach(heading => {
      if (heading) {
        observer.observe(heading);
      }
    });

    observerRef.current = observer;
    return () => observer.disconnect();
  }, [nodes]);

  // 添加点击文章内容时的目录高亮功能
  useEffect(() => {
    if (typeof window === 'undefined' || nodes.length === 0) return;
    
    // 获取所有标题元素
    const headingElements = nodes.map(node => {
      const id = node.id.replaceAll('-', '');
      return document.querySelector(`.notion-block-${id}`);
    }).filter(Boolean);
    
    // 点击处理函数
    const handleContentClick = (event) => {
      // 获取点击位置之前的所有标题
      const headingsBeforeClick = headingElements.filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.top <= event.clientY;
      });
      
      if (headingsBeforeClick.length > 0) {
        // 选择最接近点击位置的标题
        headingsBeforeClick.sort((a, b) => {
          const rectA = a.getBoundingClientRect();
          const rectB = b.getBoundingClientRect();
          return rectB.top - rectA.top; // 降序排列，最接近的在前
        });
        
        const closestHeading = headingsBeforeClick[0];
        const id = closestHeading.className.match(/notion-block-([a-zA-Z0-9]+)/)?.[1];
        
        if (id) {
          setActiveId(id);
          // 确保目录项滚动到可见区域
          setTimeout(() => {
            scrollActiveItemIntoView(id);
          }, 100);
        }
      }
    };
    
    // 获取文章内容区域
    const articleElement = document.querySelector('article');
    
    if (articleElement) {
      articleElement.addEventListener('click', handleContentClick);
      
      return () => {
        articleElement.removeEventListener('click', handleContentClick);
      };
    }
  }, [nodes]);

  // 辅助函数：将活动的目录项滚动到可视区域
  const scrollActiveItemIntoView = (id) => {
    if (!id) return;
    
    // 找到目录容器和当前活动的目录项
    const tocContainer = document.querySelector('.toc-content-container');
    const activeItem = document.querySelector(`.toc-item-${id}`);
    
    if (tocContainer && activeItem) {
      // 检查目录容器是否可见
      const tocRect = tocContainer.getBoundingClientRect();
      const isContainerVisible = 
        tocRect.top >= 0 &&
        tocRect.left >= 0 &&
        tocRect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        tocRect.right <= (window.innerWidth || document.documentElement.clientWidth);
      
      // 获取目录项的位置
      const activeItemRect = activeItem.getBoundingClientRect();
      const isItemVisible = 
        activeItemRect.top >= tocRect.top &&
        activeItemRect.bottom <= tocRect.bottom;
      
      // 如果目录容器可见，但目录项不在容器可视区域，则滚动容器
      if (isContainerVisible && !isItemVisible) {
        activeItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } 
      // 如果目录容器不可见，但我们需要显示当前目录项
      else if (!isContainerVisible) {
        // 滚动目录项到容器中间位置
        tocContainer.scrollTop = 
          activeItem.offsetTop - (tocContainer.clientHeight / 2) + (activeItem.clientHeight / 2);
      }
    }
  };

  // 高亮项改变时，确保它在可视区域内
  useEffect(() => {
    if (!activeId) return;
    
    scrollActiveItemIntoView(activeId);
  }, [activeId]);

  // 计算目录位置
  useEffect(() => {
    function positionToc() {
      if (typeof window === 'undefined') return;
      
      // 获取文章主体容器
      const articleContainer = document.querySelector('main');
      if (!articleContainer || !tocRef) return;
      
      // 计算文章主体右边界到浏览器右边界的距离
      const containerRect = articleContainer.getBoundingClientRect();
      const containerRightEdge = containerRect.right;
      const windowWidth = window.innerWidth;
      const rightGap = windowWidth - containerRightEdge;
      
      // 计算目录应该放置的位置：文章右边界 + 右侧间隙的一半 - 目录宽度的一半
      const tocWidth = 240; // w-60 = 15rem = 240px
      const idealPosition = containerRightEdge + (rightGap / 2) - (tocWidth / 2);
      
      // 确保目录至少距离文章有一定间距且不会太靠近右边缘
      const minDistanceFromContent = 40;
      const minDistanceFromEdge = 20;
      
      let finalPosition = Math.max(
        containerRightEdge + minDistanceFromContent,
        Math.min(
          idealPosition,
          windowWidth - tocWidth - minDistanceFromEdge
        )
      );
      
      // 转换为距离右边界的值
      const rightPosition = windowWidth - finalPosition - tocWidth;
      
      // 应用位置
      tocRef.style.right = `${rightPosition}px`;
    }
    
    // 初始化位置
    positionToc();
    
    // 监听窗口大小变化
    window.addEventListener('resize', positionToc);
    return () => window.removeEventListener('resize', positionToc);
  }, [tocRef]);

  return (
    <div
      className="hidden xl:block xl:fixed top-40 w-60 z-10 toc-default-position"
      style={{ right: 'auto' }}
      ref={(el) => setTocRef(el)}
    >
      {/* 目录容器 */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 w-60 custom-shadow border border-gray-100 dark:border-gray-700">
        {/* 目录标题栏 - 简化，移除折叠按钮 */}
        <div className="flex items-center mb-3">
          <MenuIcon className="h-4 w-4 mr-2 text-gray-500 dark:text-gray-400" />
          <h3 className="font-medium text-sm text-gray-700 dark:text-gray-300">目录</h3>
        </div>

        {/* 目录列表 - 始终显示 */}
        <div className="max-h-[calc(100vh-350px)] overflow-y-auto pr-2 scrollbar-thin toc-content-container">
          {nodes.map(node => {
            const id = node.id.replaceAll('-', '');
            const isActive = activeId === id;
            return (
              <div
                key={node.id}
                className={`
                  toc-item-${id} my-0.5 px-2 py-0.5 cursor-pointer rounded-lg transition-colors text-gray-500 dark:text-gray-300
                  ${isActive ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-medium' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}
                  ${node.indentLevel === 0 ? 'text-sm' : node.indentLevel === 1 ? 'ml-2 text-xs leading-tight' : 'ml-4 text-xs leading-tight'}
                `}
              >
                <a
                  data-target-id={node.id}
                  className="block"
                  onClick={() => scrollTo(node.id)}
                >
                  {node.text}
                </a>
              </div>
            );
          })}
        </div>
        
        {/* 回到顶部按钮 */}
        {showScrollElement && (
          <div className="mt-2">
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="w-full flex items-center justify-center gap-1 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-300 rounded-lg py-1.5 text-xs transition-colors"
            >
              <ArrowSmUpIcon className="w-3.5 h-3.5" />
              <span>回到顶部</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

TableOfContents.propTypes = {
  blockMap: PropTypes.object.isRequired,
  frontMatter: PropTypes.object.isRequired,
  pageTitle: PropTypes.string
}