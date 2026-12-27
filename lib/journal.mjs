export function isJournalNote(post) {
  return post.slug.startsWith('journal-')
}

export function journalOrder(a, b) {
  return (
    b.date - a.date ||
    Number(isJournalNote(a)) - Number(isJournalNote(b)) ||
    a.slug.localeCompare(b.slug, 'en', { numeric: true })
  )
}

export function journalParagraphs(blocks) {
  return blocks
    .map((block) => {
      if (!block) throw new Error('Incomplete journal blocks')
      return (block.properties?.title || []).map(([text, marks = []]) => [
        text,
        marks
      ])
    })
    .filter((parts) => parts.some(([text]) => text.trim()))
}
