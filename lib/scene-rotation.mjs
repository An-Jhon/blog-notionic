import { Quaternion } from 'three/src/math/Quaternion.js'
import { Vector3 } from 'three/src/math/Vector3.js'

export function sceneRotation() {
  const view = new Quaternion()
  const step = new Quaternion()
  const axis = new Vector3()
  let pendingX = 0,
    pendingY = 0,
    clickView = null

  function rotateView(dt) {
    const ease = 1 - Math.exp(-dt * 14)
    if (clickView) {
      if (view.angleTo(clickView) < 0.0001) {
        view.copy(clickView)
        clickView = null
      } else view.slerp(clickView, ease)
      return
    }
    // Accumulate screen-space deltas, not absolute angles. Even a fast
    // drag larger than half a turn must keep moving in the same direction.
    const distance = Math.hypot(pendingX, pendingY)
    if (!distance) return
    const fraction = distance < 0.0001 ? 1 : ease
    axis.set(pendingY, pendingX, 0).normalize()
    step.setFromAxisAngle(axis, distance * fraction)
    view.premultiply(step).normalize()
    pendingX *= 1 - fraction
    pendingY *= 1 - fraction
  }

  return {
    view,
    advance: rotateView,
    get moving() {
      return Boolean(clickView || pendingX || pendingY)
    },
    drag(dx, dy) {
      clickView = null
      pendingX += dx * 2 * Math.PI
      pendingY -= dy * 2 * Math.PI
    },
    click(x, y) {
      pendingX = pendingY = 0
      clickView = new Quaternion().setFromAxisAngle(
        axis.set(1, 0, 0),
        -y * 1.44
      )
      clickView.multiply(step.setFromAxisAngle(axis.set(0, 1, 0), x * 1.328))
    }
  }
}
