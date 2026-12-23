import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import NotionClient from '../lib/notion/client.mjs'

test('Notion requests identify the client and preserve caller headers and authentication', async () => {
  const id = '12345678-1234-1234-1234-123456789abc'
  const requests = []
  const server = http.createServer((request, response) => {
    request.resume()
    requests.push({ url: request.url, headers: request.headers })
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify({
      recordMap: { block: { [id]: { value: { id, type: 'page', content: [] } } } }
    }))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

  try {
    const client = new NotionClient({
      apiBaseUrl: `http://127.0.0.1:${server.address().port}`,
      authToken: 'test-token'
    })
    await client.getPageRaw(id)
    await client.getCollectionData(id, id, {}, {
      gotOptions: { headers: { 'x-test-header': 'preserved' } }
    })
    await client.getPage(id)
    await client.getUsers([id])

    assert.deepEqual(requests.map(({ url }) => url), [
      '/loadPageChunk', '/queryCollection', '/loadPageChunk', '/getRecordValues'
    ])
    for (const { headers } of requests) {
      assert.match(headers['user-agent'] || '', /^notionic\//)
      assert.equal(headers.cookie, 'token_v2=test-token')
      assert.equal(headers['content-type'], 'application/json')
    }
    assert.equal(requests[1].headers['x-test-header'], 'preserved')
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})
