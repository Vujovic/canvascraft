# WebGL

Set `context` to `"webgl"` or `"webgl2"` to draw with shaders. Everything else, like animation, params and export, works
the same.

```ts
const sketch = defineSketch({
    settings: {context: "webgl2"},
    sketch: ({context}) => {
        // context is a WebGL2RenderingContext
        return () => {
            context.clearColor(0.1, 0.2, 0.3, 1)
            context.clear(context.COLOR_BUFFER_BIT)
        }
    },
})
```

`defineSketch` reads `context` from the settings, so `context` in your sketch has the right type. To pass options when
the context is created, like `{ antialias: false }`, use the `attributes` setting.

## What's different

- **No background.** `background` only works for 2D. Clear the canvas yourself.
- **Pixels, not units.** WebGL draws in real pixels. Use `canvasWidth` and `canvasHeight` for the size, for example for
  a `resolution` uniform.
- **The viewport is set for you** before every frame, so it always matches the canvas.

## A shader

This sketch draws one triangle that covers the canvas, and a fragment shader colours every pixel. The colours ripple
outwards and loop every 4 seconds, because the shader is driven by `playhead`.

```ts
import {defineSketch} from "@canvascraft/core"

const vertex = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`

const fragment = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float playhead;
out vec4 color;

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y);
  float d = length(uv);
  vec3 rgb = 0.6 + 0.4 * cos(playhead * 6.2832 - d * 8.0 + vec3(0.0, 2.0, 4.0));
  vec3 background = vec3(0.11, 0.18, 0.27);
  color = vec4(mix(background, rgb, smoothstep(1.2, 0.1, d)), 1.0);
}`

const glow = defineSketch({
    settings: {context: "webgl2", animate: true, duration: 4},
    sketch: ({context: gl}) => {
        // Compile the shaders into a program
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

        // One triangle that covers the whole canvas
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
        const position = gl.getAttribLocation(program, "position")
        gl.enableVertexAttribArray(position)
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

        const resolution = gl.getUniformLocation(program, "resolution")
        const playhead = gl.getUniformLocation(program, "playhead")

        return (props) => {
            gl.uniform2f(resolution, props.canvasWidth, props.canvasHeight)
            gl.uniform1f(playhead, props.playhead)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
        }
    },
})
```

<script setup>
import { defineSketch } from "@canvascraft/core"

const vertex = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`

const fragment = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float playhead;
out vec4 color;

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y);
  float d = length(uv);
  vec3 rgb = 0.6 + 0.4 * cos(playhead * 6.2832 - d * 8.0 + vec3(0.0, 2.0, 4.0));
  vec3 background = vec3(0.11, 0.18, 0.27);
  color = vec4(mix(background, rgb, smoothstep(1.2, 0.1, d)), 1.0);
}`

const glow = defineSketch({
  settings: { context: "webgl2", animate: true, duration: 4 },
  sketch: ({ context: gl }) => {
    // Compile the shaders into a program
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)

    // One triangle that covers the whole canvas
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, "position")
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    const resolution = gl.getUniformLocation(program, "resolution")
    const playhead = gl.getUniformLocation(program, "playhead")

    return (props) => {
      gl.uniform2f(resolution, props.canvasWidth, props.canvasHeight)
      gl.uniform1f(playhead, props.playhead)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  },
})
</script>

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="glow" />
  </ClientOnly>
</div>

For anything bigger, a library like [twgl](https://twgljs.org) or [three.js](https://threejs.org) saves you this setup.
Pass it the `context` or `canvas` from the props. [three.js](/guide/three) has its own page in these docs with the full
setup.

## Clean up

When a sketch is replaced or removed, the `unload` hook runs. Free WebGL resources there:

```ts
return {
    render: () => {
        /* draw */
    },
    unload: () => gl.deleteProgram(program),
}
```
