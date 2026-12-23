import * as THREE from 'three'
import { createCat } from './cat.mjs'
import { seat, deskHeight } from './interaction.mjs'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function painted(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// A pair of complementary landscape wallpapers, drawn at screen resolution.
function wallpaper(dusk) {
  const map = painted(768, 480, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, dusk ? '#28445b' : '#ed9364')
    sky.addColorStop(0.7, dusk ? '#d5a68e' : '#ffdeb0')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = dusk ? '#fff7e3' : '#fff1c3'
    ctx.beginPath()
    ctx.arc(dusk ? 226 : 491, 155, dusk ? 46 : 78, 0, Math.PI * 2)
    ctx.fill()
    const ridges = dusk
      ? ['#7e7884', '#4c596e', '#263d52', '#112034']
      : ['#d58666', '#965456', '#503f51', '#1e2838']
    ridges.forEach((color, i) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 2) {
        const t = x / 75 + i * 2.2
        ctx.lineTo(
          x,
          202 +
            i * 67 +
            42 * Math.sin(t) +
            23 * Math.cos(t * 0.56) +
            10 * Math.sin(t * 3.3) +
            2 * Math.cos(t * 16) +
            Math.sin(t * 32)
        )
      }
      ctx.lineTo(w, h)
      ctx.fill()
    })
  })
  return new THREE.MeshBasicMaterial({ map, toneMapped: false })
}

export function createWorkspace(onReady, onError) {
  const root = new THREE.Group()
  const loader = new THREE.TextureLoader()
  function texture(name) {
    const tex = loader.load(
      '/workspace/' + name + '.jpg',
      onReady,
      undefined,
      onError
    )
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = 4
    return tex
  }
  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...extra })
  const frame = mat('#353939', { metalness: 0.46, roughness: 0.38 })
  const limestone = mat('#c6bdb0', { roughness: 0.58 })
  const fabric = mat('#455751', {
    normalMap: texture('fabric_pattern_07_nor_gl'),
    roughness: 0.96
  })
  fabric.normalScale.setScalar(0.58)
  fabric.normalMap.repeat.set(2, 2)
  const leather = mat('#293634', { roughness: 0.73 })
  const brass = mat('#d6a35a', { metalness: 0.87, roughness: 0.27 })
  const aluminum = mat('#b0b3b7', { metalness: 0.83, roughness: 0.31 })
  const black = mat('#131717', { roughness: 0.39 })
  const ceramic = mat('#e4dcc7', { roughness: 0.23 })
  const paper = mat('#f9f2df')
  const mesh = (parent, material, geometry, at) => {
    const item = new THREE.Mesh(geometry, material)
    item.position.set(...at)
    item.castShadow = item.receiveShadow = true
    parent.add(item)
    return item
  }
  function group(parent, at, yaw = 0) {
    const item = new THREE.Group()
    item.position.set(...at)
    item.rotation.y = yaw
    parent.add(item)
    return item
  }
  const box = (parent, m, size, at, r = 0.015) =>
    mesh(parent, m, new RoundedBoxGeometry(...size, 2, r), at)
  function rod(parent, material, from, to, bottom, top = bottom) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to)
    const mid = a.clone().lerp(b, 0.5).toArray()
    const item = mesh(
      parent,
      material,
      new THREE.CylinderGeometry(top, bottom, a.distanceTo(b), 24),
      mid
    )
    item.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.sub(a).normalize()
    )
    return item
  }
  function pipe(parent, material, points, r) {
    const path = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p))
    )
    return mesh(
      parent,
      material,
      new THREE.TubeGeometry(path, 32, r, 10, false),
      [0, 0, 0]
    )
  }
  function turned(parent, m, at, profile) {
    return mesh(
      parent,
      m,
      new THREE.LatheGeometry(
        profile.map(([r, y]) => new THREE.Vector2(r, y)),
        48
      ),
      at
    )
  }
  const soft = painted(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(46,28,12,.90)')
    gradient.addColorStop(0.4, 'rgba(46,28,12,.50)')
    gradient.addColorStop(1, 'rgba(46,28,12,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  function contact(parent, at, w, d, opacity) {
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: soft,
        transparent: true,
        depthWrite: false,
        opacity
      })
    )
    shade.rotation.x = -Math.PI / 2
    shade.position.set(...at)
    parent.add(shade)
    return shade
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShadowMaterial({ opacity: 0.145, depthWrite: false })
  )
  // Fade only the floor shadow near the viewport edge on narrow screens.
  floor.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec4 projected;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nprojected = gl_Position;'
      )
    shader.fragmentShader =
      'varying vec4 projected;\n' +
      shader.fragmentShader.replace(
        '#include <premultiplied_alpha_fragment>',
        `
        vec2 edge = abs(projected.xy / projected.w);
        gl_FragColor.a *= 1.0 - smoothstep(0.82, 1.0, max(edge.x, edge.y));
        #include <premultiplied_alpha_fragment>
      `
      )
  }
  floor.receiveShadow = true
  floor.rotation.x = -Math.PI / 2
  root.add(floor)
  contact(root, [0, 0.001, 0], 6.5, 4.15, 0.22)
  contact(root, [seat.x, 0.002, seat.z], 2.8, 2.35, 0.25)
  // Rounded plan corners and a narrow edge bevel are independent of slab thickness.
  function slab(parent, material, at, width, depth, thickness, radius, bevel) {
    const x = width / 2 - bevel,
      z = depth / 2 - bevel
    const path = new THREE.Shape()
    path.moveTo(-x + radius, -z)
    // Sample both long edges so the backrest can bow across its full width.
    const segments = material === fabric ? 32 : 1
    for (let i = 1; i <= segments; i++) {
      path.lineTo((x - radius) * ((2 * i) / segments - 1), -z)
    }
    path.quadraticCurveTo(x, -z, x, -z + radius)
    path.lineTo(x, z - radius)
    path.quadraticCurveTo(x, z, x - radius, z)
    for (let i = 1; i <= segments; i++) {
      path.lineTo((x - radius) * (1 - (2 * i) / segments), z)
    }
    path.quadraticCurveTo(-x, z, -x, z - radius)
    path.lineTo(-x, -z + radius)
    path.quadraticCurveTo(-x, -z, -x + radius, -z)
    const geometry = new THREE.ExtrudeGeometry(path, {
      depth: thickness - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 5,
      curveSegments: 10
    })
    geometry.center().rotateX(-Math.PI / 2)
    return mesh(parent, material, geometry, at)
  }

  // Thin warm stone top on two inset powder-coated steel frames.
  const top = deskHeight
  slab(root, limestone, [0, top - 0.052, 0], 4.65, 2.14, 0.104, 0.132, 0.017)
  for (const side of [-1, 1]) {
    const x = side * 1.975
    for (const z of [-0.815, 0.815]) {
      box(root, frame, [0.076, 2.08, 0.076], [x, 1.056, z], 0.012)
      contact(root, [x, 0.003, z], 0.47, 0.41, 0.4)
    }
    for (const y of [0.046, 2.098]) {
      box(root, frame, [0.076, 0.076, 1.706], [x, y, 0], 0.012)
    }
    contact(root, [x, 0.003, 0], 0.32, 2.57, 0.42)
  }

  const surface = group(root, [0, top, 0])
  function panel(parent, w, h, d, dusk) {
    box(parent, aluminum, [w, h, d], [0, h / 2, 0], 0.038)
    box(parent, black, [w - 0.018, h - 0.018, 0.014], [0, h / 2, d / 2], 0.007)
    mesh(
      parent,
      wallpaper(dusk),
      new THREE.PlaneGeometry(w - 0.086, h - 0.085),
      [0, h / 2, d / 2 + 0.008]
    )
    rod(
      parent,
      black,
      [0, h - 0.022, d / 2],
      [0, h - 0.022, d / 2 + 0.01],
      0.009
    )
  }
  const monitor = group(surface, [0.54, 0, -0.76], -0.095)
  contact(monitor, [0, 0.002, 0], 1.43, 0.85, 0.49)
  box(monitor, aluminum, [0.81, 0.044, 0.49], [0, 0.023, 0], 0.021)
  box(
    monitor,
    aluminum,
    [0.26, 0.99, 0.068],
    [0, 0.51, -0.075],
    0.028
  ).rotation.x = -0.11
  rod(monitor, aluminum, [0, 0.99, -0.14], [0, 0.99, 0.014], 0.15)
  const display = group(monitor, [0, 0.34, 0.035])
  display.rotation.x = -0.09
  panel(display, 2.13, 1.35, 0.092, false)
  // Concealed cable through the back of the desk.
  pipe(
    monitor,
    black,
    [
      [0.12, 0.63, -0.078],
      [0.19, 0.26, -0.19],
      [0.28, 0.09, -0.36],
      [0.32, 0.008, -0.39]
    ],
    0.012
  )
  rod(monitor, black, [0.32, 0, -0.39], [0.32, 0.009, -0.39], 0.054)

  const laptop = group(surface, [-1.03, 0, -0.24], 0.16)
  contact(laptop, [0, 0.002, 0], 2, 1.21, 0.5)
  box(laptop, aluminum, [1.32, 0.054, 0.85], [0, 0.029, 0], 0.026)
  box(laptop, black, [1.135, 0.012, 0.39], [0, 0.057, -0.122])
  const keys = []
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 13; col++) {
      if (row === 4 && col > 3 && col < 9) continue
      const space = row === 4 && col === 3
      keys.push(
        new RoundedBoxGeometry(
          space ? 0.506 : 0.076,
          0.018,
          0.064,
          1,
          0.006
        ).translate(
          space ? -0.043 : (col - 6) * 0.086,
          0.069,
          -0.27 + row * 0.074
        )
      )
    }
  }
  mesh(laptop, mat('#303235'), mergeGeometries(keys), [0, 0, 0])
  keys.forEach((key) => key.dispose())
  box(laptop, mat('#73777b'), [0.505, 0.003, 0.261], [0, 0.057, 0.234])
  box(laptop, aluminum, [0.498, 0.004, 0.253], [0, 0.058, 0.234])
  rod(laptop, black, [-0.57, 0.062, -0.394], [0.57, 0.062, -0.394], 0.036)
  const lid = group(laptop, [0, 0.063, -0.394])
  lid.rotation.x = -0.25
  panel(lid, 1.32, 0.848, 0.037, true)
  for (const z of [-0.28, -0.18])
    box(laptop, black, [0.005, 0.014, 0.055], [-0.66, 0.032, z])
  const journal = group(surface, [1.32, 0, -0.15], -0.065)
  journal.scale.setScalar(0.91)
  contact(journal, [0, 0.002, 0], 1.9, 1, 0.4)
  box(journal, leather, [1.06, 0.032, 0.734], [0, 0.018, 0])
  for (const side of [-1, 1]) {
    const half = group(journal, [side * 0.253, 0.067, 0])
    half.rotation.z = side * 0.049
    box(half, paper, [0.5, 0.064, 0.695], [0, 0, 0], 0.012)
    const ink = painted(256, 368, (ctx) => {
      ctx.fillStyle = '#faf5e7'
      ctx.fillRect(0, 0, 256, 368)
      ctx.fillStyle = '#c9c4af'
      for (let i = 0; i < 16; i++) ctx.fillRect(22, 42 + i * 19, 210, 1)
    })
    mesh(
      half,
      mat('#ffffff', { map: ink }),
      new THREE.PlaneGeometry(0.48, 0.68),
      [0, 0.033, 0]
    ).rotation.x = -Math.PI / 2
  }
  rod(journal, black, [0.41, 0.139, -0.235], [0.27, 0.137, 0.24], 0.018)
  rod(journal, brass, [0.27, 0.137, 0.24], [0.256, 0.133, 0.285], 0.018, 0.002)
  rod(journal, brass, [0.405, 0.139, -0.218], [0.399, 0.139, -0.197], 0.019)
  for (let i = 0; i < 2; i++) {
    const book = group(surface, [-1.94, i * 0.107, -0.115], i ? 0.1 : -0.07)
    const cover = i ? mat('#a6492b') : leather
    box(book, paper, [0.56, 0.082, 0.746], [0.009, 0.055, 0])
    for (const y of [0.01, 0.098])
      box(book, cover, [0.611, 0.018, 0.78], [0, y, 0], 0.008)
    box(book, cover, [0.041, 0.1, 0.778], [-0.286, 0.055, 0], 0.018)
    for (const z of [-0.31, 0.31])
      box(book, brass, [0.006, 0.098, 0.016], [-0.307, 0.055, z])
  }
  const cup = group(surface, [1.99, 0, -0.145], -0.22)
  contact(cup, [0, 0.002, 0], 0.82, 0.78, 0.58)
  turned(
    cup,
    ceramic,
    [0, 0, 0],
    [
      [0, 0],
      [0.108, 0],
      [0.134, 0.018],
      [0.145, 0.05],
      [0.151, 0.293],
      [0.145, 0.304],
      [0.13, 0.302],
      [0.127, 0.28],
      [0.126, 0.07],
      [0, 0.06]
    ]
  )
  pipe(
    cup,
    ceramic,
    [
      [0.134, 0.245, 0],
      [0.21, 0.239, 0],
      [0.248, 0.175, 0],
      [0.218, 0.103, 0],
      [0.133, 0.074, 0]
    ],
    0.023
  )
  rod(
    cup,
    mat('#351d10', { roughness: 0.15 }),
    [0, 0.25, 0],
    [0, 0.255, 0],
    0.131
  )

  // Ribbed stoneware and arching leaves with a folded central vein.
  const plant = group(surface, [-1.94, 0, -0.8])
  contact(plant, [0, 0.002, 0], 0.93, 0.88, 0.52)
  const pot = mat('#bc6946', { roughness: 0.87 })
  turned(
    plant,
    pot,
    [0, 0, 0],
    [
      [0, 0],
      [0.164, 0],
      [0.187, 0.03],
      [0.225, 0.36],
      [0.24, 0.37],
      [0.24, 0.418],
      [0.234, 0.43],
      [0.204, 0.43],
      [0.201, 0.37]
    ]
  )
  rod(plant, mat('#32251a'), [0, 0.368, 0], [0, 0.4, 0], 0.21)
  const foliage = ['#25492b', '#537034', '#395c2d', '#759045'].map((color) =>
    mat(color, { side: THREE.DoubleSide, roughness: 0.48 })
  )
  for (let i = 0; i < 18; i++) {
    const yaw = i * 2.39996
    const branch = group(plant, [0, 0.38, 0], yaw)
    const h = 0.16 + (i % 6) * 0.127,
      spread = 0.095 + 0.05 * Math.sin(i * 8)
    const leafLength = 0.32 + 0.13 * Math.cos(i * 4)
    const height = (i % 6) * 0.053
    pipe(
      branch,
      foliage[i % 4],
      [
        [0, 0, 0],
        [0, h * 0.66, spread * 0.45],
        [0, h, spread]
      ],
      0.008
    )
    const blade = new THREE.PlaneGeometry(1, 1, 6, 12)
    const pos = blade.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const t = pos.getY(j) + 0.5,
        x = pos.getX(j) * 2
      const width =
        Math.sin(Math.PI * t) ** 0.75 * (0.085 + 0.029 * Math.sin(i))
      pos.setXYZ(
        j,
        x * width,
        h +
          height * t +
          0.115 * Math.sin(t * Math.PI) -
          t * t * 0.085 +
          Math.abs(x) * width * 0.45,
        spread + t * leafLength
      )
    }
    blade.computeVertexNormals()
    mesh(branch, foliage[i % 4], blade, [0, 0, 0])
  }

  // Upholstered pads on a continuous bent steel cantilever.
  const chair = group(root, [seat.x, 0, seat.z], seat.yaw)
  const y = seat.y
  slab(chair, fabric, [0, y - 0.076, 0], 1.48, 1.33, 0.152, 0.235, 0.064)
  const back = slab(
    chair,
    fabric,
    [0, y + 0.685, 0.745],
    1.48,
    0.46,
    0.132,
    0.145,
    0.055
  )
  const pos = back.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    pos.setY(i, pos.getY(i) - 0.25 * x * x)
  }
  back.geometry.computeVertexNormals()
  back.rotation.x = Math.PI / 2 - 0.135

  // Use tangent arcs to keep the straight sections of the runners straight.
  const tube = new THREE.CurvePath()
  const sides = [-1, 1].map((side) => {
    const x = 0.536 * side
    contact(chair, [x, 0.003, 0], 0.34, 1.93, 0.41)
    return [
      [x, y + 0.68, 0.655],
      [x, y - 0.183, 0.53],
      [x, y - 0.183, -0.5],
      [x, 0.033, -0.566],
      [x, 0.033, 0.592]
    ]
  })
  const points = [...sides[0], ...sides[1].reverse()].map(
    (p) => new THREE.Vector3(...p)
  )
  let start = points[0]
  for (let i = 1; i < points.length - 1; i++) {
    const bend = points[i]
    const before = bend
      .clone()
      .lerp(points[i - 1], 0.152 / bend.distanceTo(points[i - 1]))
    const after = bend
      .clone()
      .lerp(points[i + 1], 0.152 / bend.distanceTo(points[i + 1]))
    tube.add(new THREE.LineCurve3(start, before))
    tube.add(new THREE.QuadraticBezierCurve3(before, bend, after))
    start = after
  }
  tube.add(new THREE.LineCurve3(start, points[points.length - 1]))
  mesh(
    chair,
    frame,
    new THREE.TubeGeometry(tube, 180, 0.033, 14, false),
    [0, 0, 0]
  )
  const cat = createCat(onReady, onError)
  root.add(cat.root)
  const shade = contact(cat.root, [0, 0.005, 0], 0.68, 1.47, 0.38)
  const update = (delta, reducedMotion, focus, dragging) => {
    const weight = cat.update(delta, reducedMotion, focus, dragging)
    const height = cat.root.position.y
    const ground = height > (top + seat.y) / 2 ? top : seat.y
    shade.position.y = 0.005 + ground - height
    shade.material.opacity = 0.38 * weight
    shade.visible = weight > 0
  }
  return { root, update, dispose: cat.dispose }
}
