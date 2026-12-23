import * as THREE from 'three'

const { clamp, damp, smoothstep } = THREE.MathUtils

// The original eyes are painted on the face. Fit two convex corneas to the
// sockets and mask each iris independently where its upper/lower lids meet.
function eye(head, side, pupil, gaze, lid) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    envMapIntensity: 0.18,
    metalness: 0.02
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { pupil, gaze, lid })
    shader.vertexShader =
      'varying vec2 eyeUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\neyeUV=position.xy;'
      )
    shader.fragmentShader =
      'varying vec2 eyeUV; uniform float lid,pupil; uniform vec2 gaze;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec2 p = eyeUV;
      float edge = max(0., 1. - p.x*p.x);
      float crease = -.13 + .18*p.x*p.x;
      if (abs(p.y - crease*lid) > (1.-lid)*.82*pow(edge,.68)) discard;
      vec2 iris = p - gaze;
      float r = length(iris);
      float a = atan(iris.y,iris.x);
      float threads = .055*sin(31.*a+7.*r) + .038*cos(47.*a-6.*r);
      vec3 blue = mix(vec3(.006,.039,.112),vec3(.038,.22,.40),clamp(.45-p.y*.63+threads,0.,1.));
      vec3 rim = vec3(.012,.019,.038);
      vec3 irisColor = mix(blue, rim, smoothstep(.57,.91,r));
      float pupilEdge=length(iris/vec2(pupil,.66));
      diffuseColor.rgb = mix(vec3(.003,.006,.014),irisColor,smoothstep(.90,1.08,pupilEdge));
      diffuseColor.rgb *= .95-.45*p.y;
      `
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float gleam = 1.-smoothstep(.085,.17,length(eyeUV-vec2(-.23,.29)-gaze*.37));
      outgoingLight += vec3(1.35)*gleam*(1.-lid);
      #include <opaque_fragment>
      `
        )
  }
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material)
  globe.position.set(side * 0.084, 0.054, 0.231)
  globe.scale.set(0.051, 0.043, 0.019)
  globe.rotation.set(-0.22, side * 0.39, side * 0.12)
  head.add(globe)
  return globe
}

export function createGaze(scene) {
  const head = scene.getObjectByName('Head')
  const neck = scene.getObjectByName('Neck')
  const ears = ['EarL', 'EarR'].map((name) => scene.getObjectByName(name))
  const bones = [head, neck, ...ears]
  const baked = bones.map((b) => b.quaternion.clone())
  const pupil = { value: 0.46 },
    gaze = { value: new THREE.Vector2() }
  const lids = [{ value: 0 }, { value: 0 }]
  const eyes = lids.map((lid, i) => eye(head, i ? 1 : -1, pupil, gaze, lid))
  const aim = new THREE.Vector3(),
    origin = new THREE.Vector3(),
    world = new THREE.Quaternion()
  let time = 0,
    blinkAt = 2.4,
    blinkLength = 0.27,
    glanceAt = 1,
    glance = 0
  let yaw = 0,
    pitch = 0,
    tilt = 0,
    alert = 0
  // The mixer may skip writing a constant track. Restore the authored pose
  // before sampling again so procedural offsets never accumulate.
  function restore() {
    bones.forEach((b, i) => b.quaternion.copy(baked[i]))
  }
  function update(dt, pose, stroke, reduced) {
    bones.forEach((b, i) => baked[i].copy(b.quaternion))
    const { clip, phase, interest, look } = pose
    const resting = clip === 'Sit' || clip === 'Idle' || clip === 'Tap'
    const sleep =
      clip === 'Sleep'
        ? 1
        : clip === 'LieDown'
        ? smoothstep(phase, 0.52, 0.91)
        : 0
    time += dt
    if (time > blinkAt + blinkLength) {
      blinkAt = time + 2.2 + Math.random() * 5
      blinkLength = Math.random() < 0.28 ? 0.62 : 0.22 + Math.random() * 0.12
    }
    if (time > glanceAt) {
      glanceAt = time + 0.6 + Math.random() * 2.4
      glance = (Math.random() - 0.5) * 0.22
    }
    // Keep sight of the target during pursuit without twisting the neck
    // away from the landing spot in flight.
    const tracking = resting
      ? 1
      : clip === 'Walk'
      ? 0.64
      : clip === 'Turn'
      ? 0.4
      : clip === 'SitDown'
      ? 0.72
      : 0
    const strength = look ? interest * tracking : 0
    let horizontal = 0,
      vertical = 0
    if (strength) {
      head.getWorldPosition(origin)
      head.getWorldQuaternion(world)
      // Aim a little in front of the face along the cursor ray. Even a ray
      // through the nose then gives a well-defined look direction.
      const range = look.origin.distanceTo(origin)
      look
        .at(Math.max(0, range - 1.05), aim)
        .sub(origin)
        .applyQuaternion(world.invert())
      horizontal = clamp(Math.atan2(aim.x, aim.z), -1.04, 1.04) * strength
      vertical =
        clamp(Math.atan2(aim.y, Math.hypot(aim.x, aim.z)), -0.48, 0.49) *
        strength
    }
    const rate = resting ? 5.3 : 12
    yaw = damp(yaw, horizontal * 0.85, rate, dt)
    pitch = damp(pitch, -vertical * 0.86, rate, dt)
    tilt = damp(
      tilt,
      strength * (0.09 * Math.sin(time * 2.1) - 0.11 * horizontal),
      4,
      dt
    )
    alert = damp(alert, strength, 7, dt)
    if (reduced) yaw = pitch = tilt = alert = 0
    neck.rotateY(yaw * 0.32)
    neck.rotateX(pitch * 0.32)
    head.rotateY(yaw * 0.68)
    head.rotateX(pitch * 0.68)
    head.rotateZ(tilt)
    ears.forEach((ear, i) => {
      const flick = Math.max(0, Math.cos(time * 1.51 + i * 1.4)) ** 88
      ear.rotateX(-alert * 0.19 + (reduced ? 0 : 0.14 * flick))
      ear.rotateY((i ? 1 : -1) * alert * 0.13)
    })
    const x = clamp(
      (horizontal - yaw) * 0.9 + glance * (1 - strength),
      -0.29,
      0.29
    )
    const y = clamp((vertical + pitch) * 0.9, -0.21, 0.22)
    gaze.value.x = reduced ? 0 : damp(gaze.value.x, x, 21, dt)
    gaze.value.y = reduced ? 0 : damp(gaze.value.y, y, 21, dt)
    pupil.value = reduced
      ? 0.46
      : damp(
          pupil.value,
          0.46 + 0.14 * strength + 0.025 * Math.sin(time * 1.1),
          3,
          dt
        )
    lids.forEach((lid, i) => {
      const t = clamp((time - blinkAt - i * 0.012) / blinkLength, 0, 1)
      const blink = Math.sin(Math.PI * t) ** 2
      lid.value = reduced ? 0 : Math.max(sleep, blink, stroke * 0.88)
      eyes[i].visible = lid.value < 0.98
    })
  }
  return { restore, update }
}
