import { color, defineSketch, param } from "@canvascraft/core"
import fragment from "./shader.frag.glsl?raw"
import vertex from "./shader.vert.glsl?raw"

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
        gl.uniform1f(warp, props.params.warp)
        gl.uniform3fv(colorA, color.parse(props.params.colorA).slice(0, 3))
        gl.uniform3fv(colorB, color.parse(props.params.colorB).slice(0, 3))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      },
      unload: () => gl.deleteProgram(program),
    }
  },
})
