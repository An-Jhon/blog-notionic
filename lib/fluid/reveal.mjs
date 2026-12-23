import { getCentralLight } from './light-bounds.mjs'

const vertexSource = `#version 300 es
precision highp float;
layout(location=0) in vec2 position;
out vec2 uv;
void main(){ uv=position*.5+.5; gl_Position=vec4(position,0.,1.); }
`

const fieldSource = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D field;
uniform vec2 size;
vec4 sampleField(vec2 p) {
  vec2 pixel=clamp(p,vec2(0.),vec2(1.))*size-.5;
  vec2 base=floor(pixel), f=fract(pixel);
  vec2 lo=(base+.5)/size, hi=lo+1./size;
  return mix(mix(texture(field,lo),texture(field,vec2(hi.x,lo.y)),f.x),
             mix(texture(field,vec2(lo.x,hi.y)),texture(field,hi),f.x),f.y);
}
`

const injectSource = `
uniform vec2 point, force;
uniform float aspect, radius, amount;
void main(){
  vec2 p=(uv-point)*vec2(aspect,1.);
  float weight=exp(-dot(p,p)/radius);
  vec4 old=sampleField(uv);
  float density=min(old.r+amount*weight,4.);
  vec2 velocity=mix(old.gb,force,clamp(weight*amount*.65,0.,.88));
  outColor=vec4(density,velocity,1.);
}
`

const evolveSource = `
uniform float dt, time;
void main(){
  vec4 local=sampleField(uv);
  vec2 p=uv*vec2(size.x/size.y,1.);
  float t=time*.27;
  vec2 curl=vec2(sin(p.x*13.+t)*cos(p.y*19.-t),
                -13./19.*cos(p.x*13.+t)*sin(p.y*19.-t));
  curl+=.44*vec2(cos(p.y*37.+t*1.6),sin(p.x*31.-t));
  vec2 back=uv-(local.gb+curl*.032)*dt;
  vec4 center=sampleField(back);
  vec2 pixel=1./size;
  vec4 nearby=(sampleField(back+vec2(pixel.x,0.))+sampleField(back-vec2(pixel.x,0.))+
               sampleField(back+vec2(0.,pixel.y))+sampleField(back-vec2(0.,pixel.y)))*.25;
  vec4 value=mix(center,nearby,1.-exp(-dt*12.));
  float variation=.8+.2*sin(p.x*29.+p.y*17.+t)*cos(p.y*23.-t);
  float density=max(value.r*exp(-.75*variation*dt),0.);
  outColor=vec4(density,value.gb*exp(-dt*1.8),1.);
}
`

const displaySource = `
uniform vec2 lightCenter, lightRadius;
uniform float time;
void main(){
  float density=sampleField(uv).r;
  float movingReveal=smoothstep(.10,.62,density);
  float distance=length((uv-lightCenter)/lightRadius);
  // Only the outer feather moves; the name and subtitle never fade out.
  float ripple=.055*sin(uv.x*29.+time*.35)*cos(uv.y*23.-time*.28);
  float organicDistance=distance+ripple*smoothstep(1.,1.6,distance);
  float defaultReveal=1.-smoothstep(1.,1.6,organicDistance);
  float reveal=max(defaultReveal,movingReveal);
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  float edge=4.*reveal*(1.-reveal);
  outColor=vec4(vec3(.028,.032,.030)*edge*(.8+.2*grain),1.-reveal);
}
`

export function createFluidReveal({ scene, canvas, identity, onError }) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false
  })
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null

  const shaders = [], programs = [], pending = []
  let targets = [], width = 0, height = 0, read = 0, light = null
  let frame = null, lastTime = 0, previous = null, paused = false, visible = true, disposed = false
  let resizeObserver, intersectionObserver, vao, buffer

  function dispose() {
    if (disposed) return
    disposed = true
    if (frame !== null) cancelAnimationFrame(frame)
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    document.removeEventListener('visibilitychange', updateActivity)
    scene.removeEventListener('pointermove', pointer)
    scene.removeEventListener('pointerdown', pointer)
    scene.removeEventListener('pointerleave', leave)
    scene.removeEventListener('pointerup', endTouch)
    scene.removeEventListener('pointercancel', leave)
    canvas.removeEventListener('webglcontextlost', contextLost)
    targets.forEach(({ texture, fbo }) => { gl.deleteTexture(texture); gl.deleteFramebuffer(fbo) })
    programs.forEach(program => gl.deleteProgram(program))
    shaders.forEach(shader => gl.deleteShader(shader))
    if (vao) gl.deleteVertexArray(vao)
    if (buffer) gl.deleteBuffer(buffer)
  }

  function contextLost(event) {
    event.preventDefault()
    dispose()
    onError()
  }

  function compile(type, source) {
    const shader = gl.createShader(type)
    shaders.push(shader)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
    return shader
  }

  function program(vertex, source) {
    const p = gl.createProgram()
    programs.push(p)
    gl.attachShader(p, vertex)
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fieldSource + source))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name
      u[name] = gl.getUniformLocation(p, name)
    }
    return { p, u }
  }

  function target(w, h) {
    const texture = gl.createTexture(), fbo = gl.createFramebuffer()
    // Track allocations immediately so initialization errors can be cleaned up.
    targets.push({ texture, fbo })
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Fluid framebuffer unavailable')
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  let inject, evolve, display
  function begin(p) {
    gl.useProgram(p.p)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, targets[read].texture)
    gl.uniform1i(p.u.field, 0)
    gl.uniform2f(p.u.size, width, height)
  }

  function draw(swap = true) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, swap ? targets[1 - read].fbo : null)
    gl.viewport(0, 0, swap ? width : canvas.width, swap ? height : canvas.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    if (swap) read = 1 - read
  }

  function present(now) {
    if (!light) return
    begin(display)
    gl.uniform2f(display.u.lightCenter, ...light.center)
    gl.uniform2f(display.u.lightRadius, ...light.radius)
    gl.uniform1f(display.u.time, now / 1000)
    draw(false)
  }

  function resize() {
    if (disposed) return
    const box = scene.getBoundingClientRect(), name = identity.getBoundingClientRect()
    if (!box.width || !box.height) return
    light = getCentralLight(box.width, box.height, {
      x: name.left - box.left, y: name.top - box.top, width: name.width, height: name.height
    })
    const nextH = 256, nextW = Math.round(nextH * box.width / box.height)
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    const pixelWidth = Math.round(box.width * ratio), pixelHeight = Math.round(box.height * ratio)
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    }
    if (width !== nextW || height !== nextH) {
      targets.forEach(({ texture, fbo }) => { gl.deleteTexture(texture); gl.deleteFramebuffer(fbo) })
      targets = []
      width = nextW; height = nextH; read = 0
      target(width, height); target(width, height)
    }
    present(performance.now())
  }

  function pointer(event) {
    if (paused || (event.pointerType === 'touch' && event.type === 'pointermove' && !event.buttons)) return
    const box = scene.getBoundingClientRect(), now = performance.now()
    const x = (event.clientX - box.left) / box.width, y = 1 - (event.clientY - box.top) / box.height
    if (previous) {
      const dx = x - previous.x, dy = y - previous.y
      const seconds = Math.max((now - previous.time) / 1000, .012)
      const count = Math.min(18, Math.max(1, Math.ceil(Math.hypot(dx * width / height, dy) / .025)))
      const vx = Math.max(-.75, Math.min(.75, dx / seconds * .3))
      const vy = Math.max(-.75, Math.min(.75, dy / seconds * .3))
      for (let i = 1; i <= count; i++) {
        pending.push([previous.x + dx * i / count, previous.y + dy * i / count, vx, vy, .9, .0028])
      }
    } else pending.push([x, y, 0, 0, 1, .004])
    if (pending.length > 64) pending.splice(0, pending.length - 64)
    previous = { x, y, time: now }
  }
  function leave() { previous = null }
  function endTouch(event) { if (event.pointerType === 'touch') leave() }

  function animate(now) {
    frame = null
    if (disposed) return
    try {
      const dt = Math.min((now - lastTime) / 1000, .033)
      lastTime = now
      let budget = 0
      while (pending.length && budget++ < 24) {
        const [x, y, vx, vy, amount, radius] = pending.shift()
        begin(inject)
        gl.uniform2f(inject.u.point, x, y)
        gl.uniform2f(inject.u.force, vx, vy)
        gl.uniform1f(inject.u.aspect, width / height)
        gl.uniform1f(inject.u.radius, radius)
        gl.uniform1f(inject.u.amount, amount)
        draw()
      }
      begin(evolve)
      gl.uniform1f(evolve.u.dt, dt)
      gl.uniform1f(evolve.u.time, now / 1000)
      draw()
      present(now)
      // Preserve the rAF timestamp across continuous frames. Pause/resume
      // resets the clock in updateActivity instead of dropping render time.
      frame = requestAnimationFrame(animate)
    } catch (error) {
      dispose()
      onError()
    }
  }

  function updateActivity() {
    const active = !disposed && !paused && visible && !document.hidden
    if (active && frame === null) {
      lastTime = performance.now()
      frame = requestAnimationFrame(animate)
    } else if (!active && frame !== null) {
      cancelAnimationFrame(frame)
      frame = null
      previous = null
    }
  }

  try {
    const vertex = compile(gl.VERTEX_SHADER, vertexSource)
    inject = program(vertex, injectSource)
    evolve = program(vertex, evolveSource)
    display = program(vertex, displaySource)
    vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    resize()
    resizeObserver = new ResizeObserver(() => {
      try { resize() } catch (error) { dispose(); onError() }
    })
    resizeObserver.observe(scene)
    resizeObserver.observe(identity)
    intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      updateActivity()
    })
    intersectionObserver.observe(scene)
    document.addEventListener('visibilitychange', updateActivity)
    scene.addEventListener('pointermove', pointer, { passive: true })
    scene.addEventListener('pointerdown', pointer, { passive: true })
    scene.addEventListener('pointerleave', leave)
    scene.addEventListener('pointerup', endTouch)
    scene.addEventListener('pointercancel', leave)
    canvas.addEventListener('webglcontextlost', contextLost)
    updateActivity()
    return {
      dispose,
      setPaused(value) { paused = value; previous = null; updateActivity() }
    }
  } catch (error) {
    dispose()
    throw error
  }
}
