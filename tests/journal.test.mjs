import test from 'node:test'
import assert from 'node:assert/strict'
import { journalOrder, journalParagraphs } from '../lib/journal.mjs'

test('same-day notes retain their original order after the issue', () => {
  const slugs = ['newsletter-1211', 'journal-20231211', 'journal-20231211-2']
  const posts = slugs.map((slug) => ({ slug, date: 1 }))
  assert.deepEqual(
    posts
      .reverse()
      .sort(journalOrder)
      .map((p) => p.slug),
    slugs
  )
})

test('short entries keep paragraphs, line breaks, links and emphasis', () => {
  const marks = [['a', 'https://example.org'], ['b']]
  const blocks = [
    { properties: { title: [['第一行\n第二行']] } },
    { properties: { title: [['第二段', marks]] } }
  ]
  assert.deepEqual(journalParagraphs(blocks), [
    [['第一行\n第二行', []]],
    [['第二段', marks]]
  ])
  assert.throws(() => journalParagraphs([null]), /Incomplete/)
})
