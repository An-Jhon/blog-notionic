import * as THREE from 'three'

// Sample by triangle area, so dense facial topology doesn't get a thicker coat.
// All three corners of a tapered tuft use the same blended bone weights.
export function makeFur(body) {
  const source = body.geometry
  const { position, normal, uv, skinIndex, skinWeight } = source.attributes
  const index = source.index.array
  const area = new Float32Array(index.length / 3)
  const triangle = new THREE.Triangle()
  let total = 0
  for (let i = 0; i < area.length; i++) {
    triangle.setFromAttributeAndIndices(
      position,
      index[3 * i],
      index[3 * i + 1],
      index[3 * i + 2]
    )
    total += triangle.getArea()
    area[i] = total
  }
  let seed = 734
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const count = 22000
  const geometry = new THREE.BufferGeometry()
  for (const [name, size] of Object.entries({
    position: 3,
    normal: 3,
    uv: 2,
    skinIndex: 4,
    skinWeight: 4,
    tuft: 2
  })) {
    const Type = name === 'skinIndex' ? Uint16Array : Float32Array
    geometry.setAttribute(
      name,
      new THREE.BufferAttribute(new Type(count * 3 * size), size)
    )
  }
  const out = geometry.attributes
  const p = new THREE.Vector3(),
    n = new THREE.Vector3(),
    st = new THREE.Vector2()
  const tangent = new THREE.Vector3(),
    flow = new THREE.Vector3(),
    tmp = new THREE.Vector3()
  const weights = new Float32Array(body.skeleton.bones.length)
  const smooth = THREE.MathUtils.smoothstep
  let vertex = 0
  for (let sample = 0; sample < count; sample++) {
    const target = random() * total
    let lo = 0,
      hi = area.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (area[mid] < target) lo = mid + 1
      else hi = mid
    }
    const a = Math.sqrt(random()),
      b = random()
    const bary = [1 - a, a * (1 - b), a * b]
    weights.fill(0)
    p.setScalar(0)
    n.setScalar(0)
    st.setScalar(0)
    for (let j = 0; j < 3; j++) {
      const v = index[3 * lo + j],
        w = bary[j]
      p.addScaledVector(tmp.fromBufferAttribute(position, v), w)
      n.addScaledVector(tmp.fromBufferAttribute(normal, v), w)
      st.x += uv.getX(v) * w
      st.y += uv.getY(v) * w
      for (let k = 0; k < 4; k++)
        weights[skinIndex.getComponent(v, k)] +=
          skinWeight.getComponent(v, k) * w
    }
    const { x, y, z } = p
    const tail = smooth(y - z, 0.52, 0.85) * (1 - smooth(z, -0.48, -0.18))
    const face = smooth(z, 0.54, 0.84) * smooth(y, 0.13, 0.34)
    const bib = smooth(z, 0.15, 0.6) * (1 - smooth(y, 0.08, 0.41))
    const length =
      (0.066 + 0.07 * bib + 0.065 * tail) *
      (1 - face) *
      smooth(y, -0.62, -0.21) *
      (0.52 + 0.63 * random())
    if (length < 0.009 || (y > 0.54 && z > 0.4)) continue
    const bones = []
    for (let i = 0; i < weights.length; i++) if (weights[i] > 0) bones.push(i)
    bones.sort((a, b) => weights[b] - weights[a])
    const ids = bones.slice(0, 4)
    const sum = ids.reduce((acc, id) => acc + weights[id], 0)
    const values = ids.map((id) => weights[id] / sum)
    while (ids.length < 4) {
      ids.push(0)
      values.push(0)
    }
    n.normalize()
    // Comb away from the face and down the flanks, outward along the plume.
    flow.set(
      0.13 * Math.sin(z * 23 + y * 14) + 0.14 * (random() - 0.5),
      -0.89 + 0.71 * tail,
      -0.44 + 0.62 * bib - 0.55 * tail
    )
    flow.addScaledVector(n, -flow.dot(n)).normalize()
    tangent
      .crossVectors(n, flow)
      .normalize()
      .multiplyScalar(0.0035 + random() * 0.0055)
    flow
      .addScaledVector(n, 0.42 + 0.45 * random())
      .normalize()
      .multiplyScalar(length)
    const tint = random()
    for (let j = 0; j < 3; j++) {
      tmp.copy(p).addScaledVector(n, -0.007)
      if (j === 2) tmp.add(flow)
      else tmp.addScaledVector(tangent, j === 0 ? -1 : 1)
      out.position.setXYZ(vertex, tmp.x, tmp.y, tmp.z)
      out.normal.setXYZ(vertex, n.x, n.y, n.z)
      out.uv.setXY(vertex, st.x, st.y)
      out.skinIndex.setXYZW(vertex, ...ids)
      out.skinWeight.setXYZW(vertex, ...values)
      out.tuft.setXY(vertex, j === 2 ? 1 : 0, tint)
      vertex++
    }
  }
  geometry.setDrawRange(0, vertex)
  const material = new THREE.MeshStandardMaterial({
    map: body.material.map,
    roughness: 1,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true
  })
  const fur = new THREE.SkinnedMesh(geometry, material)
  fur.bind(body.skeleton, body.bindMatrix)
  fur.frustumCulled = false
  fur.name = 'Ruff'
  return fur
}
