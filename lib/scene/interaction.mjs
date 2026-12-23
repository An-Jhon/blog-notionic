import { Plane, Vector3, Vector2, Raycaster, MathUtils } from 'three'

// OrbitControls measures polar angles from world up. This is the lowest view.
export const homeAzimuth = 0.46
export const lowAngle = 1.36
export const seat = { x: 0.15, y: 1.29, z: 2.32, yaw: -0.76 }
export const deskHeight = 2.24
const chairFacing = Math.PI / 2 + seat.yaw
export const lanes = {
  // The desk lane runs along the clear front edge. The chair lane follows
  // the long axis of the cushion, slightly away from the backrest.
  chair: {
    x: seat.x - 0.105 * Math.sin(seat.yaw),
    y: seat.y,
    z: seat.z - 0.105 * Math.cos(seat.yaw),
    yaw: chairFacing,
    limit: 0.19,
    gate: 0.13
  },
  desk: {
    x: 0,
    y: deskHeight,
    z: 0.64,
    yaw: Math.PI / 2,
    limit: 1.48,
    gate: 0.32
  }
}

const deskPlane = new Plane(new Vector3(0, 1, 0), -deskHeight)
const seatPlane = new Plane(new Vector3(0, 1, 0), -seat.y)
const up = new Vector3(0, 1, 0)
const point = new Vector3()

// Direct hits on the furniture take priority over the expanded hover zones.
export function surfaceAt(ray) {
  let hit = null
  if (ray.direction.y >= 0) return null
  if (
    ray.intersectPlane(deskPlane, point) &&
    Math.abs(point.x) <= 2.325 &&
    Math.abs(point.z) <= 1.07
  )
    hit = { surface: 'desk', x: point.x }
  if (!hit && ray.intersectPlane(seatPlane, point)) {
    point.x -= seat.x
    point.z -= seat.z
    point.applyAxisAngle(up, -seat.yaw)
    if (Math.abs(point.x) <= 0.74 && Math.abs(point.z) <= 0.665)
      hit = { surface: 'chair', x: point.x }
  }
  return hit
}

// At a low elevation, even a full-size desktop is only a few pixels deep.
// Project the walkable paths onto the display and allow a cat-height band
// around them. Use perspective-correct interpolation along each path.
export function pointerRay(camera) {
  const pointer = new Vector2()
  const raycaster = new Raycaster()
  const a = new Vector3(),
    b = new Vector3()
  const axis = new Vector2(),
    delta = new Vector2()
  function laneTarget(surface, lane, bounds) {
    const span = surface === 'desk' ? 2.325 : 0.74
    const dx = span * Math.sin(lane.yaw),
      dz = span * Math.cos(lane.yaw)
    a.set(lane.x - dx, lane.y, lane.z - dz).applyMatrix4(
      camera.matrixWorldInverse
    )
    b.set(lane.x + dx, lane.y, lane.z + dz).applyMatrix4(
      camera.matrixWorldInverse
    )
    const nearDepth = -a.z,
      farDepth = -b.z
    a.applyMatrix4(camera.projectionMatrix)
    b.applyMatrix4(camera.projectionMatrix)
    const aspect = bounds.width / bounds.height
    axis.set((b.x - a.x) * aspect, b.y - a.y)
    delta.set((pointer.x - a.x) * aspect, pointer.y - a.y)
    const t = MathUtils.clamp(
      delta.dot(axis) / Math.max(0.0001, axis.lengthSq()),
      0,
      1
    )
    const v = (t * nearDepth) / ((1 - t) * farDepth + t * nearDepth)
    const height =
      camera.projectionMatrix.elements[5] /
      MathUtils.lerp(nearDepth, farDepth, v)
    delta.addScaledVector(axis, -t)
    const above = delta.y / height
    const side = delta.x / height
    // A visitor pointing at the cat's face is above its paws. Favor the
    // seat near the cat and the long desktop farther to either side.
    const error = Math.hypot(side * 0.56, above - 0.35)
    return { surface, x: span * (2 * v - 1), error, above, side }
  }
  return ({ clientX, clientY }, bounds) => {
    pointer.set(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((clientY - bounds.top) / bounds.height) * 2
    )
    camera.updateMatrixWorld()
    raycaster.setFromCamera(pointer, camera)
    const ray = raycaster.ray.clone()
    let hit = surfaceAt(ray)
    const desk = laneTarget('desk', lanes.desk, bounds)
    const chair = laneTarget('chair', lanes.chair, bounds)
    if (!hit) {
      if (
        chair.error < desk.error &&
        Math.abs(chair.side) < 0.56 &&
        chair.above > -0.68 &&
        chair.above < 1.15
      )
        hit = chair
      else if (desk.above > -1.58 && desk.above < 1.55) hit = desk
      else if (chair.above > -1.35 && chair.above < 0.96) hit = chair
    }
    return { ray, hit }
  }
}
