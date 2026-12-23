import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createWorkspace } from './workspace.mjs'
import { lowAngle, homeAzimuth, pointerRay } from './interaction.mjs'

export function mountWorkspace(host, onError, label) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power'
    })
  } catch (error) {
    onError(error)
    return () => {}
  }
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 150)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.setClearColor(0xfafafa, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  const canvas = renderer.domElement
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', label)
  canvas.tabIndex = 0
  host.appendChild(canvas)

  const room = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const environment = generator.fromScene(room, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.63
  generator.dispose()
  room.dispose()
  const hemisphere = new THREE.HemisphereLight(0xf8fcff, 0xc5b8a1, 0.94)
  scene.add(hemisphere)
  const key = new THREE.DirectionalLight(0xfff5e3, 2.67)
  key.position.set(-3, 8, 5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, {
    left: -5,
    right: 5,
    top: 6,
    bottom: -5,
    near: 0.1,
    far: 25
  })
  key.shadow.normalBias = 0.025
  key.shadow.bias = -0.0001
  key.shadow.radius = 15
  key.shadow.blurSamples = 16
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xdce9f4, 0.78)
  fill.position.set(5, 5, -4)
  scene.add(fill)
  const { root, update, dispose } = createWorkspace(requestFrame, (error) => {
    if (!disposed) onError(error)
  })
  scene.add(root)

  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 1.47, 0.51)
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = 0.09
  controls.rotateSpeed = 0.55
  controls.zoomSpeed = 0.6
  controls.minPolarAngle = 0.52
  controls.maxPolarAngle = lowAngle
  const projectPointer = pointerRay(camera)
  let focus = null
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.ROTATE
  }

  let frame = 0,
    disposed = false,
    dragging = false,
    lastFrame = 0,
    homeDistance = 0
  const leave = () => {
    focus = null
  }
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const size = () => {
    const { width, height } = host.getBoundingClientRect()
    if (!width || !height) return
    const aspect = width / height
    camera.aspect = aspect
    const distance = Math.max(14, 14.4 / aspect)
    const first = homeDistance === 0
    const offset = first
      ? new THREE.Vector3().setFromSphericalCoords(
          distance,
          lowAngle,
          homeAzimuth
        )
      : camera.position
          .clone()
          .sub(controls.target)
          .multiplyScalar(distance / homeDistance)
    camera.position.copy(controls.target).add(offset)
    controls.position0
      .setFromSphericalCoords(distance, lowAngle, homeAzimuth)
      .add(controls.target)
    homeDistance = distance
    controls.minDistance = distance * 0.72
    controls.maxDistance = distance * 1.5
    camera.updateProjectionMatrix()
    controls.update()
    if (first) controls.saveState()
    renderer.setSize(width, height)
    requestFrame()
  }
  const draw = (now) => {
    frame = 0
    if (disposed || document.hidden) return
    if (lastFrame && now - lastFrame < 1000 / 30) {
      requestFrame()
      return
    }
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0
    lastFrame = now
    const changing = controls.update(delta)
    update(
      delta,
      motion.matches,
      !dragging && !motion.matches ? focus : null,
      dragging
    )
    renderer.render(scene, camera)
    host.dataset.sceneReady = 'true'
    if (changing || dragging || !motion.matches) requestFrame()
  }
  function requestFrame() {
    if (!frame && !disposed && !document.hidden)
      frame = window.requestAnimationFrame(draw)
  }
  const move = (event) => {
    if (
      dragging ||
      event.buttons ||
      event.pointerType === 'touch' ||
      motion.matches
    )
      return
    focus = projectPointer(event, canvas.getBoundingClientRect())
    requestFrame()
  }
  const start = () => {
    leave()
    dragging = true
    canvas.style.cursor = 'grabbing'
    requestFrame()
  }
  const end = () => {
    leave()
    dragging = false
    canvas.style.cursor = 'grab'
    requestFrame()
  }
  const keyboard = (event) => {
    leave()
    const position = camera.position.clone().sub(controls.target)
    const spherical = new THREE.Spherical().setFromVector3(position)
    if (event.key === 'ArrowLeft') spherical.theta -= 0.12
    else if (event.key === 'ArrowRight') spherical.theta += 0.12
    else if (event.key === 'ArrowUp') spherical.phi -= 0.09
    else if (event.key === 'ArrowDown') spherical.phi += 0.09
    else if (event.key === '+' || event.key === '=') spherical.radius *= 0.9
    else if (event.key === '-') spherical.radius *= 1.1
    else if (event.key === 'Home' || event.key === 'Escape') {
      controls.reset()
      requestFrame()
      return
    } else return
    event.preventDefault()
    spherical.theta = THREE.MathUtils.clamp(
      spherical.theta,
      controls.minAzimuthAngle,
      controls.maxAzimuthAngle
    )
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi,
      controls.minPolarAngle,
      controls.maxPolarAngle
    )
    spherical.radius = THREE.MathUtils.clamp(
      spherical.radius,
      controls.minDistance,
      controls.maxDistance
    )
    camera.position.setFromSpherical(spherical).add(controls.target)
    controls.update()
    requestFrame()
  }
  const visibility = () => {
    if (document.hidden) {
      window.cancelAnimationFrame(frame)
      frame = 0
      lastFrame = 0
    } else {
      leave()
      requestFrame()
    }
  }
  const contextLost = (event) => {
    event.preventDefault()
    window.cancelAnimationFrame(frame)
    frame = 0
    onError(new Error('WebGL context lost'))
  }
  const observer = new ResizeObserver(size)
  observer.observe(host)
  controls.addEventListener('change', requestFrame)
  controls.addEventListener('start', start)
  controls.addEventListener('end', end)
  window.addEventListener('pointermove', move)
  document.documentElement.addEventListener('pointerleave', leave)
  canvas.addEventListener('keydown', keyboard)
  canvas.addEventListener('webglcontextlost', contextLost)
  motion.addEventListener('change', requestFrame)
  document.addEventListener('visibilitychange', visibility)
  canvas.style.cursor = 'grab'
  size()

  return () => {
    disposed = true
    window.cancelAnimationFrame(frame)
    observer.disconnect()
    controls.removeEventListener('change', requestFrame)
    controls.removeEventListener('start', start)
    controls.removeEventListener('end', end)
    controls.dispose()
    window.removeEventListener('pointermove', move)
    document.documentElement.removeEventListener('pointerleave', leave)
    canvas.removeEventListener('keydown', keyboard)
    canvas.removeEventListener('webglcontextlost', contextLost)
    motion.removeEventListener('change', requestFrame)
    document.removeEventListener('visibilitychange', visibility)
    const geometries = new Set(),
      materials = new Set(),
      textures = new Set()
    scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry)
      for (const material of Array.isArray(object.material)
        ? object.material
        : [object.material]) {
        if (!material) continue
        materials.add(material)
        for (const value of Object.values(material))
          if (value?.isTexture) textures.add(value)
      }
    })
    geometries.forEach((item) => item.dispose())
    textures.forEach((item) => item.dispose())
    materials.forEach((item) => item.dispose())
    dispose()
    environment.dispose()
    key.shadow.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
}
