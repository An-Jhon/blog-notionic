export function getCentralLight(width, height, identity) {
  if (!width || !height) return null
  return {
    center: [(identity.x + identity.width / 2) / width, 1 - (identity.y + identity.height / 2) / height],
    // The entire identity rectangle fits inside the fully clear ellipse.
    // Keep the animated feathering outside this padded, stable core.
    radius: [
      (identity.width / 2 + 36) * Math.SQRT2 / width,
      (identity.height / 2 + 32) * Math.SQRT2 / height
    ]
  }
}
