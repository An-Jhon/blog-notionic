// One instanced quad per particle. The fragment shader softens distant dots
// and leaves a short, tapered wake only during fast movement.
const vertex = `#version 300 es
layout(location=0) in vec4 particle;
layout(location=1) in vec2 previous;
uniform vec2 viewport;
uniform float scale;
uniform float centerY;
uniform vec3 palette[49];
uniform float shutter;
out vec2 local;
out vec3 tint;
out float radius;
out float blur;
out float trail;
void main() {
  vec2 point = particle.xy * scale + vec2(viewport.x * .5, centerY);
  vec2 motion = (particle.xy - previous) * scale;
  float speed = length(motion);
  vec2 axis = speed > .001 ? motion / speed : vec2(1., 0.);
  float farField = 1. - smoothstep(0., 24., particle.w);
  radius = particle.z * scale;
  blur = .5 + farField * radius * .85;
  trail = min(radius * 1.7, max(0.,speed - 3.) * shutter);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  local = (corner * 2. - 1.) * (radius + blur) - vec2((1. - corner.x)*trail,0.);
  point += mat2(axis, vec2(-axis.y,axis.x)) * local;
  gl_Position = vec4((point / viewport * 2. - 1.) * vec2(1.,-1.),0.,1.);
  tint = palette[int(particle.w)];
}`
const fragment = `#version 300 es
precision highp float;
in vec2 local;
in vec3 tint;
in float radius;
in float blur;
in float trail;
out vec4 color;
void main() {
  float tail = clamp(-local.x, 0., trail);
  float d = length(local + vec2(tail,0.));
  float alpha = 1. - smoothstep(radius - blur, radius + blur, d);
  alpha *= min(1.,radius/blur) * (1. - .76 * tail / max(.001,trail));
  color = vec4(tint * alpha,alpha);
}`

function programFor(gl) {
  const program = gl.createProgram()
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw new Error(error)
  }
  return program
}

export function particleRenderer(canvas, capacity) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false
  })
  if (!gl) return canvasRenderer(canvas)
  const program = programFor(gl)
  gl.useProgram(program)
  const uniform = (name) => gl.getUniformLocation(program, name)
  const viewport = uniform('viewport'),
    scale = uniform('scale'),
    center = uniform('centerY'),
    palette = uniform('palette[0]'),
    shutter = uniform('shutter')
  const buffers = [gl.createBuffer(), gl.createBuffer()]
  buffers.forEach((buffer) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, capacity * 16, gl.DYNAMIC_DRAW)
  })
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  for (const index of [0, 1]) {
    gl.enableVertexAttribArray(index)
    gl.vertexAttribDivisor(index, 1)
  }
  let frame = 0,
    previousCount = 0
  return {
    gpu: true,
    colors(rgb) {
      gl.uniform3fv(
        palette,
        rgb.flat().map((x) => x / 255)
      )
    },
    draw(points, count, unit, y, animate) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(viewport, canvas.width, canvas.height)
      gl.uniform1f(scale, unit)
      gl.uniform1f(center, y)
      gl.uniform1f(shutter, animate && previousCount === count ? 0.19 : 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[frame])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, points, 0, count * 4)
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0)
      frame = 1 - frame
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[frame])
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 0)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
      previousCount = count
    },
    dispose() {
      buffers.forEach((buffer) => gl.deleteBuffer(buffer))
      gl.deleteProgram(program)
    }
  }
}

function canvasRenderer(canvas) {
  const c = canvas.getContext('2d')
  let palette
  return {
    colors(rgb) {
      palette = rgb.map((channels) => 'rgb(' + channels.join(',') + ')')
    },
    draw(points, count, unit, y) {
      c.resetTransform()
      c.clearRect(0, 0, canvas.width, canvas.height)
      c.setTransform(unit, 0, 0, unit, canvas.width / 2, y)
      for (let j = 0; j < count * 4; j += 4) {
        c.fillStyle = palette[points[j + 3]]
        c.beginPath()
        c.arc(points[j], points[j + 1], points[j + 2], 0, Math.PI * 2)
        c.fill()
      }
    },
    dispose() {}
  }
}
