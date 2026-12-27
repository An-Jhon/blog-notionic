export const scenes = ['gravity', 'field', 'birds', 'terrain', 'space']

// Draw without replacement. A fresh deck must not start with the last work.
export function drawScene(state, random = Math.random) {
  let remaining = state?.remaining
  const last = state?.last
  if (
    !Array.isArray(remaining) ||
    !remaining.length ||
    new Set(remaining).size !== remaining.length ||
    !remaining.every((name) => scenes.includes(name) && name !== last)
  ) {
    remaining = [...scenes]
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[remaining[i], remaining[j]] = [remaining[j], remaining[i]]
    }
    if (remaining[0] === last) {
      const j = 1 + Math.floor(random() * (remaining.length - 1))
      ;[remaining[0], remaining[j]] = [remaining[j], remaining[0]]
    }
  }
  return { last: remaining[0], remaining: remaining.slice(1) }
}

const key = 'anjhon.home.deck.v1'
let fallback
export function nextScene() {
  let state = fallback
  try {
    state = JSON.parse(sessionStorage.getItem(key)) || fallback
  } catch {
    // Private browsing may restrict storage.
  }
  fallback = drawScene(state)
  try {
    sessionStorage.setItem(key, JSON.stringify(fallback))
  } catch {
    // The in-memory deck still works during client-side navigation.
  }
  return fallback.last
}
