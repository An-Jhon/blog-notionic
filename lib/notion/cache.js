import fs from 'fs'
import path from 'path'

class NotionCache {
  constructor(cacheDir = '.notion-cache') {
    this.cacheDir = path.join(process.cwd(), cacheDir)
    this.ensureCacheDir()
  }

  ensureCacheDir() {
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true })
    }
  }

  getCacheKey(key) {
    return path.join(this.cacheDir, `${key}.json`)
  }

  get(key) {
    try {
      const cacheFile = this.getCacheKey(key)
      if (!fs.existsSync(cacheFile)) return null

      const data = JSON.parse(fs.readFileSync(cacheFile, 'utf8'))
      if (this.isExpired(data)) {
        this.delete(key)
        return null
      }
      return data.value
    } catch (error) {
      console.error('Cache read error:', error)
      return null
    }
  }

  set(key, value, ttl = 3600) {
    try {
      const cacheFile = this.getCacheKey(key)
      const data = {
        value,
        timestamp: Date.now(),
        ttl: ttl * 1000 // Convert to milliseconds
      }
      fs.writeFileSync(cacheFile, JSON.stringify(data))
    } catch (error) {
      console.error('Cache write error:', error)
    }
  }

  delete(key) {
    try {
      const cacheFile = this.getCacheKey(key)
      if (fs.existsSync(cacheFile)) {
        fs.unlinkSync(cacheFile)
      }
    } catch (error) {
      console.error('Cache delete error:', error)
    }
  }

  isExpired(data) {
    return Date.now() - data.timestamp > data.ttl
  }

  clear() {
    try {
      if (fs.existsSync(this.cacheDir)) {
        fs.readdirSync(this.cacheDir).forEach(file => {
          fs.unlinkSync(path.join(this.cacheDir, file))
        })
      }
    } catch (error) {
      console.error('Cache clear error:', error)
    }
  }
}

export const notionCache = new NotionCache()