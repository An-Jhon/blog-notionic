const BLOG = require('./blog.config')
const { fontFamily } = require('tailwindcss/defaultTheme')
const isCjkLanguage = ['zh', 'zh-cn', 'zh-tw', 'zh-hk', 'ko', 'ja'].some((value) =>
  String(BLOG.lang || '').toLowerCase().includes(value)
)
const cjkClassName = isCjkLanguage ? 'cjk-compact-spacing' : ''
const fontSansCJK = !cjkClassName
  ? []
  : [`"Noto Sans CJK ${cjkClassName}"`, `"Noto Sans ${cjkClassName}"`]
const fontSerifCJK = !cjkClassName
  ? []
  : [`"Noto Serif CJK ${cjkClassName}"`, `"Noto Serif ${cjkClassName}"`]

module.exports = {
  // mode: 'jit',
  content: ['./pages/**/*.js', './components/**/*.js', './layouts/**/*.js'],
  // darkMode: BLOG.appearance === 'auto' ? 'media' : 'class', // or 'media' or 'class'
  darkMode: 'class', // or 'media' or 'class'
  future: {
    hoverOnlyWhenSupported: true
  },
  theme: {
    extend: {
      maxWidth: {
        'custom-3xl': '52rem',
      },
      colors: {
        day: {
          DEFAULT: BLOG.lightBackground || '#ffffff'
        },
        night: {
          DEFAULT: BLOG.darkBackground || '#000000'
        }
      },
      fontFamily: {
        sans: [...fontFamily.sans, ...fontSansCJK],
        serif: [...fontFamily.serif, ...fontSerifCJK],
        noEmoji: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif'
        ]
      }
    }
  },
  variants: {
    extend: {}
  },
  plugins: []
}
