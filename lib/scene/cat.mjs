import { makeFur } from './fur.mjs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { createBehavior, catScale as scale } from './behavior.mjs'
import { createGaze } from './gaze.mjs'

// Use bind-pose coordinates so the white blaze and seal points follow the skin.
function applyBicolorCoat(material, strands = false) {
  material.customProgramCacheKey = () =>
    strands ? 'ragdoll-fur' : 'ragdoll-coat'
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 coat;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ncoat = position;'
      )
    if (strands) {
      shader.vertexShader =
        'attribute vec2 tuft; varying vec2 strand;\n' +
        shader.vertexShader.replace(
          'coat = position;',
          'coat = position; strand = tuft;'
        )
      shader.fragmentShader =
        'varying vec2 strand;\n' +
        shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal *= faceDirection;'
        )
    }
    shader.fragmentShader =
      'varying vec3 coat;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        float x = abs(coat.x);
        float y = coat.y;
        float z = coat.z;
        float face = smoothstep(0.71, 0.83, z);
        float eyes = length((vec2(x,y)-vec2(.083,.393))*vec2(1.,1.15));
        float mask = face * smoothstep(.042,.062,eyes);
        float blaze = 1. - smoothstep(.45,.505, y + 1.65*x - 3.1*x*x);
        vec3 fur = diffuseColor.rgb;
        vec3 ivory = vec3(.83,.79,.735) * (.84 + .16 * fur.r);
        fur = mix(fur, fur * .63 + vec3(.09,.066,.057), mask);
        fur = mix(fur, ivory, mask*blaze);
        float nose = length((vec3(x,y,z)-vec3(0.,.314,.959))*vec3(1.,1.5,1.6));
        fur = mix(fur, vec3(.70,.307,.296), 1.-smoothstep(.017,.032,nose));
        float tail = smoothstep(.49,.94,y-z)*smoothstep(.21,.46,-z);
        fur *= mix(vec3(1.), vec3(.185,.154,.165), tail);
        float eyeArea = face * (1. - smoothstep(.044,.065,eyes));
        float lid = abs(y - .39 - 1.55 * pow(abs(x - .083),2.));
        vec3 closed = mix(vec3(.025,.015,.012),vec3(.126,.092,.08),smoothstep(.002,.009,lid));
        fur = mix(fur,closed,eyeArea);
        diffuseColor.rgb = fur * .71;
        ${
          strands
            ? `
          diffuseColor.rgb *= mix(.57,1.21,strand.y) + strand.x*.16;
          diffuseColor.a *= (1.-smoothstep(.16,1.,strand.x))*.72;
        `
            : ''
        }
      `
      )
  }
}

export function createCat(onReady, onError) {
  const root = new THREE.Group()
  let mixer,
    current,
    gaze,
    disposed = false
  const actions = new Map()
  const behavior = createBehavior()
  const initial = behavior(0)
  const still = { ...initial, position: initial.position.clone() }
  // The source mesh has a closed mouth. A small tongue follows the head
  // through the three strokes baked into the grooming clip.
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshStandardMaterial({ color: '#e8817e', roughness: 0.36 })
  )
  tongue.position.set(0.014, -0.094, 0.296)
  tongue.visible = false
  root.visible = false
  root.add(tongue)
  new GLTFLoader().load(
    '/workspace/ragdoll.glb',
    ({ scene, animations }) => {
      scene.traverse((object) => {
        if (!object.isSkinnedMesh) return
        object.castShadow = true
        object.receiveShadow = true
        object.frustumCulled = false
        object.material.metalness = 0
        object.material.normalScale.setScalar(0.62)
        applyBicolorCoat(object.material)
        if (disposed) {
          object.geometry.dispose()
          Object.values(object.material).forEach((value) => {
            if (value?.isTexture) value.dispose()
          })
          object.material.dispose()
          object.skeleton.dispose()
        }
      })
      if (disposed) return
      const body = scene.getObjectByName('Ragdoll')
      const fur = makeFur(body)
      applyBicolorCoat(fur.material, true)
      body.add(fur)
      scene.scale.setScalar(scale)
      scene.position.y = 0.7233 * scale
      scene.getObjectByName('Head').add(tongue)
      gaze = createGaze(scene)
      root.add(scene)
      root.visible = true
      mixer = new THREE.AnimationMixer(scene)
      for (const clip of animations) {
        actions.set(clip.name, mixer.clipAction(clip))
      }
      onReady()
    },
    undefined,
    (error) => {
      if (!disposed) onError(error)
    }
  )

  function update(delta, reducedMotion, focus, dragging) {
    if (!mixer) return 0
    const pose = reducedMotion ? still : behavior(delta, focus, dragging)
    const { position, yaw, clip, phase } = pose
    root.position.copy(position)
    root.rotation.y = yaw
    const action = actions.get(clip)
    gaze.restore()
    if (current !== action || reducedMotion) {
      const fade = ['Walk', 'Turn', 'JumpUp', 'JumpDown'].includes(clip)
        ? 0.12
        : 0.21
      if (reducedMotion) mixer.stopAllAction()
      else current?.fadeOut(fade)
      action.reset().play()
      action.paused = true
      if (current && !reducedMotion) action.fadeIn(fade)
      current = action
    }
    action.time =
      THREE.MathUtils.clamp(phase, 0, 0.99999) * action.getClip().duration
    mixer.update(reducedMotion ? 0 : delta)
    const stroke =
      clip === 'Groom'
        ? Math.max(
            ...[
              [0.255, 0.15],
              [0.424, 0.164],
              [0.702, 0.214]
            ].map(
              ([center, width]) =>
                Math.cos(
                  Math.min(
                    Math.PI / 2,
                    (Math.abs(phase - center) * Math.PI) / width
                  )
                ) ** 2
            )
          )
        : 0
    gaze.update(reducedMotion ? 0 : delta, pose, stroke, reducedMotion)
    tongue.visible = stroke > 0.05
    if (tongue.visible) {
      tongue.scale.set(0.021, 0.012, 0.022 * stroke)
      tongue.position.z = 0.296 + 0.018 * stroke
    }
    if (!clip.startsWith('Jump')) return 1
    return (
      1 -
      THREE.MathUtils.smoothstep(phase, 0.24, 0.38) +
      THREE.MathUtils.smoothstep(phase, 0.67, 0.79)
    )
  }
  return {
    root,
    update,
    dispose() {
      disposed = true
      mixer?.stopAllAction()
      if (mixer) mixer.uncacheRoot(mixer.getRoot())
      root.getObjectByName('Ragdoll')?.skeleton.dispose()
    }
  }
}
