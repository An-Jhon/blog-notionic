/**
 * 判断当前环境是否为开发环境
 */
export const isDevelopment = process.env.NODE_ENV === 'development'

/**
 * 判断当前环境是否为生产环境
 */
export const isProduction = process.env.NODE_ENV === 'production' 