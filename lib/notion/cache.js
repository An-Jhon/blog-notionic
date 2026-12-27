import fs from 'fs'
import path from 'path'
import { tmpdir } from 'node:os'

class NotionCache {
  constructor(cacheDir = '.notion-cache') {
    this.pending = new Map()
    // Vercel functions only have temporary writable storage.
    const root = process.env.VERCEL ? tmpdir() : process.cwd()
    this.cacheDir = path.join(root, cacheDir)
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

  read(key) {
    try {
      return JSON.parse(fs.readFileSync(this.getCacheKey(key), 'utf8'))
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('Cache read error:', error)
      return null
    }
  }

  get(key) {
    const data = this.read(key)
    return data && !this.isExpired(data) ? data.value : null
  }

  async remember(key, load) {
    const data = this.read(key)
    if (data && !this.isExpired(data)) return data.value

    let refresh = this.pending.get(key)
    if (!refresh) {
      refresh = Promise.resolve()
        .then(load)
        .then((value) => {
          this.set(key, value)
          return value
        })
        .finally(() => this.pending.delete(key))
      this.pending.set(key, refresh)
    }

    // Local previews can use the last successful snapshot during a refresh.
    if (
      process.env.NODE_ENV === 'development' &&
      data &&
      Date.now() - data.timestamp < 7 * 24 * 3600 * 1000
    ) {
      refresh.catch((error) =>
        console.warn('Notion refresh failed:', key, error.message)
      )
      return data.value
    }
    return refresh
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
        fs.readdirSync(this.cacheDir).forEach((file) => {
          fs.unlinkSync(path.join(this.cacheDir, file))
        })
      }
    } catch (error) {
      console.error('Cache clear error:', error)
    }
  }
}

export const notionCache = new NotionCache()
