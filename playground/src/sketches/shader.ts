import { defineSketch } from "@canvascraft/core"

const vertex = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`

const fragment = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float playhead;
out vec4 color;
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
  float t = playhead * 6.2831853;
  float d = length(uv);
  float rings = sin(d * 24.0 - t * 2.0 + atan(uv.y, uv.x) * 3.0);
  vec3 col = 0.5 + 0.5 * cos(t + d * 4.0 + vec3(0.0, 2.0, 4.0));
  color = vec4(col * smoothstep(0.0, 0.05, rings) * (1.0 - d), 1.0);
}`

export default defineSketch(
  { context: "webgl2", dimensions: [1080, 1080], animate: true, duration: 6, fps: 30, name: "shader" },
  ({ context: gl }) => {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "")
      return shader
    }

    const program = gl.createProgram()
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment))
    gl.linkProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

    const position = gl.getAttribLocation(program, "position")
    const uResolution = gl.getUniformLocation(program, "resolution")
    const uPlayhead = gl.getUniformLocation(program, "playhead")

    return {
      render({ canvasWidth, canvasHeight, playhead }) {
        gl.useProgram(program)
        gl.enableVertexAttribArray(position)
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
        gl.uniform2f(uResolution, canvasWidth, canvasHeight)
        gl.uniform1f(uPlayhead, playhead)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      },
      unload() {
        gl.deleteProgram(program)
        gl.deleteBuffer(buffer)
      },
    }
  },
)
