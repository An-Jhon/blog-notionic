import test from 'node:test'
import assert from 'node:assert/strict'
import { notionCache } from '../lib/notion/cache.js'

test('concurrent requests share one Notion load and retry after failure', async () => {
  const key = 'test-' + process.pid
  let loads = 0
  try {
    await assert.rejects(
      notionCache.remember(key, () => {
        throw new Error('offline')
      })
    )
    const load = async () => ++loads
    const values = await Promise.all([
      notionCache.remember(key, load),
      notionCache.remember(key, load)
    ])
    assert.deepEqual(values, [1, 1])
    assert.equal(await notionCache.remember(key, load), 1)
  } finally {
    notionCache.delete(key)
  }
})

test('local preview serves expired snapshots during refresh', async () => {
  const key = 'test-stale-' + process.pid
  const env = process.env.NODE_ENV
  try {
    process.env.NODE_ENV = 'development'
    notionCache.set(key, 'old', -1)
    const warn = console.warn
    try {
      console.warn = () => {}
      assert.equal(
        await notionCache.remember(key, async () => {
          throw new Error('offline')
        }),
        'old'
      )
      await assert.rejects(notionCache.pending.get(key), /offline/)
      assert.equal(notionCache.read(key).value, 'old')
    } finally {
      console.warn = warn
    }
    let finish
    const fresh = new Promise((resolve) => {
      finish = resolve
    })
    assert.equal(await notionCache.remember(key, () => fresh), 'old')
    finish('new')
    await notionCache.pending.get(key)
    assert.equal(notionCache.get(key), 'new')
  } finally {
    if (env === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = env
    notionCache.delete(key)
  }
})
