import { color, defineSketch, param } from "@canvascraft/core"

const vertex = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`

const fragment = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float playhead;
uniform float warp;
uniform vec3 colorA;
uniform vec3 colorB;
out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p *= 2.0;
    amp *= 0.5;
  }
  return sum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / min(resolution.x, resolution.y) * 3.0;
  float angle = playhead * 6.2832;
  vec2 orbit = vec2(cos(angle), sin(angle)) * 0.6; // a circle, so the loop is seamless

  vec2 q = vec2(fbm(uv + orbit), fbm(uv - orbit + 5.2));
  float n = fbm(uv + warp * q);

  vec3 rgb = mix(colorA, colorB, smoothstep(0.2, 0.8, n));
  rgb *= 0.6 + 0.6 * n;
  fragColor = vec4(rgb, 1.0);
}`

export default defineSketch({
  settings: { context: "webgl2", animate: true, duration: 6 },
  params: {
    warp: param.number(3, { min: 0, max: 6, step: 0.1 }),
    colorA: param.color("#0b3d91"),
    colorB: param.color("#f2a65a"),
  },
  sketch: ({ context: gl }) => {
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, "position")
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    const resolution = gl.getUniformLocation(program, "resolution")
    const playhead = gl.getUniformLocation(program, "playhead")
    const warp = gl.getUniformLocation(program, "warp")
    const colorA = gl.getUniformLocation(program, "colorA")
    const colorB = gl.getUniformLocation(program, "colorB")

    return {
      render: (props) => {
        gl.uniform2f(resolution, props.canvasWidth, props.canvasHeight)
        gl.uniform1f(playhead, props.playhead)
        // Params go straight into the shader. color.parse gives channels from 0 to 1, as GLSL wants.
        gl.uniform1f(warp, props.params.warp)
        gl.uniform3fv(colorA, color.parse(props.params.colorA).slice(0, 3))
        gl.uniform3fv(colorB, color.parse(props.params.colorB).slice(0, 3))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      },
      unload: () => gl.deleteProgram(program),
    }
  },
})
