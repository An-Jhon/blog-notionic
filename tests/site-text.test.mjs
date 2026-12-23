import test from 'node:test'
import assert from 'node:assert/strict'
import { siteText, getSiteText } from '../lib/site-text.mjs'

test('both interface languages cover every shared message', () => {
  assert.deepEqual(Object.keys(siteText.zh).sort(), Object.keys(siteText.en).sort())
  for (const value of Object.values(siteText.zh)) assert.ok(value.length)
  for (const value of Object.values(siteText.en)) assert.ok(value.length)
  assert.equal(getSiteText(undefined), siteText.zh)
  assert.equal(getSiteText('en'), siteText.en)
})
