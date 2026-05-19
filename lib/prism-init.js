// This file initializes Prism.js for syntax highlighting
// 使用普通的方式导入 Prism
const Prism = require('prismjs')

// 导入基本语言支持
require('prismjs/components/prism-bash')
require('prismjs/components/prism-c')
require('prismjs/components/prism-cpp')
require('prismjs/components/prism-docker')
require('prismjs/components/prism-diff')
require('prismjs/components/prism-git')
require('prismjs/components/prism-go')
require('prismjs/components/prism-graphql')
require('prismjs/components/prism-javascript')
require('prismjs/components/prism-typescript')
require('prismjs/components/prism-markup')
require('prismjs/components/prism-python')
require('prismjs/components/prism-yaml')

module.exports = Prism 