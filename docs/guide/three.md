<script setup>
import hills from "./three/hills"
import planet from "./three/planet"
</script>

# three.js

[three.js](https://threejs.org) draws 3D scenes with WebGL. It runs inside a canvascraft sketch with no extra package:
canvascraft keeps the canvas sized, runs the loop and exports, and three.js draws each frame.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="planet" />
  </ClientOnly>
</div>

Install it next to canvascraft:

```sh
pnpm add three
pnpm add -D @types/three
```

## The setup

Give three.js the sketch's canvas and context, then use three hooks:

```ts
import { defineSketch } from "@canvascraft/core"
import * as THREE from "three"

const cube = defineSketch({
  settings: { context: "webgl2", animate: true, duration: 6 },
  sketch: ({ canvas, context }) => {
    const renderer = new THREE.WebGLRenderer({ canvas, context })
    renderer.setPixelRatio(1)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    camera.position.z = 5

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial())
    scene.add(mesh)

    return {
      resize: ({ canvasWidth, canvasHeight }) => {
        renderer.setSize(canvasWidth, canvasHeight, false)
        camera.aspect = canvasWidth / canvasHeight
        camera.updateProjectionMatrix()
      },
      render: ({ playhead }) => {
        mesh.rotation.y = playhead * Math.PI * 2
        renderer.render(scene, camera)
      },
      unload: () => renderer.dispose(),
    }
  },
})
```

| Hook     | What it does with three.js                                                 |
| -------- | -------------------------------------------------------------------------- |
| `resize` | Matches the renderer and the camera to the canvas, also for bigger exports |
| `render` | Moves things, then draws the scene                                         |
| `unload` | Frees the renderer when the sketch is replaced or removed                  |

## Two settings to get right

**`context: "webgl2"`.** three.js only works with WebGL 2.

**Pixel ratio 1, and `false` in `setSize`.** canvascraft already sizes the canvas in real pixels, and `canvasWidth`
and `canvasHeight` are those pixels. three.js would otherwise multiply them by the screen's pixel ratio a second time,
and change the canvas's CSS size, which canvascraft looks after.

## Animate with the playhead

Drive the scene from `playhead` or `time`, not from three.js's own clock. Then the loop closes neatly, and a recording
or GIF has every frame in the right place, however slowly it's saved.

The sketch above does this with a turning planet and a ring of 900 points. The points come from `createRandom`, so the
ring is the same on every reload:

<<< ./three/planet.ts

## Pointer, controls and loading

Move your pointer over the hills to lift them, and drag to look around. This sketch isn't animated: it only draws when
something changes.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="hills" />
  </ClientOnly>
</div>

### Find what's under the pointer

A three.js `Raycaster` tells you which objects are under the pointer. It wants the position from -1 to 1, with y
pointing up, so convert [`pointer`](./sketches) first:

```ts
const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()

return {
  render: ({ pointer, width, height }) => {
    ndc.set((pointer.x / width) * 2 - 1, -(pointer.y / height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const [hit] = pointer.inside ? raycaster.intersectObject(mesh) : []

    mesh.scale.setScalar(hit ? 1.2 : 1)
    renderer.render(scene, camera)
  },
}
```

`hit.point` is the spot in the scene. The hills use it to lift the pillars around it. Because `render` reads `pointer`,
a still sketch draws again whenever the pointer moves.

### Orbit and drag

three.js's controls work on the sketch's canvas:

```ts
import { OrbitControls } from "three/addons/controls/OrbitControls.js"

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.addEventListener("change", () => props.requestRender())

return {
  render: () => {
    controls.update()
    renderer.render(scene, camera)
  },
  unload: () => controls.dispose(),
}
```

- **`props.requestRender()`** draws a new frame when the camera moves. Without it, a still or paused sketch doesn't
  change while you drag. `props` is what your sketch function receives.
- **`controls.update()`** in `render` is what makes damping work, also in a still sketch: it keeps drawing until the
  camera has come to rest.
- **`controls.dispose()`** in `unload` removes the listeners. Without it, every reload adds another set.

`DragControls` moves objects instead of the camera. It sends `"drag"` where `OrbitControls` sends `"change"`. If you use
both, turn orbiting off during a drag:

```ts
import { DragControls } from "three/addons/controls/DragControls.js"

const drag = new DragControls([mesh], camera, canvas)
drag.addEventListener("drag", () => props.requestRender())
drag.addEventListener("dragstart", () => (controls.enabled = false))
drag.addEventListener("dragend", () => (controls.enabled = true))
```

::: tip On a page that scrolls
`OrbitControls` zooms with the scroll wheel and takes over touch, so the page can't scroll over the canvas. The hills
set `controls.enableZoom = false` for the wheel, and `canvas.style.touchAction = "pan-y"` after creating the controls,
so swiping up and down still scrolls.
:::

### Load models and textures

Make the sketch function `async` and wait for your files with `loadAsync`. The first frame is drawn once everything is
there:

```ts
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"

const model = defineSketch({
  settings: { context: "webgl2" },
  sketch: async ({ canvas, context }) => {
    const [gltf, sky] = await Promise.all([
      new GLTFLoader().loadAsync("/robot.glb"),
      new THREE.TextureLoader().loadAsync("/sky.jpg"),
    ])

    const renderer = new THREE.WebGLRenderer({ canvas, context })
    const scene = new THREE.Scene()
    scene.add(gltf.scene)
    scene.background = sky

    /* camera and hooks, like in the setup above */
  },
})
```

If the sketch is replaced or removed while it's still loading, canvascraft runs its `unload` as soon as the loading is
done.

To show the scene right away and let files pop in later, use `load` with a callback, and ask for a new frame when it's
done:

```ts
new THREE.TextureLoader().load("/metal.jpg", (texture) => {
  material.map = texture
  material.needsUpdate = true
  props.requestRender()
})
```

### Post-processing

Effects like bloom run through an `EffectComposer`. It keeps its own copy of the size, so set it in `resize` next to the
renderer's:

```ts
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"
import { OutputPass } from "three/addons/postprocessing/OutputPass.js"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"

renderer.setPixelRatio(1)
renderer.setClearColor("#10131c")

const bloom = new UnrealBloomPass(new THREE.Vector2(), 0.6, 0.4, 0.2)
const output = new OutputPass()
const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
composer.addPass(bloom)
composer.addPass(output)

return {
  resize: ({ canvasWidth, canvasHeight }) => {
    renderer.setSize(canvasWidth, canvasHeight, false)
    composer.setSize(canvasWidth, canvasHeight)
    camera.aspect = canvasWidth / canvasHeight
    camera.updateProjectionMatrix()
  },
  render: () => composer.render(),
  unload: () => {
    bloom.dispose()
    output.dispose()
    composer.dispose()
    renderer.dispose()
  },
}
```

- **Create the composer after `setPixelRatio(1)`**, because it copies the renderer's pixel ratio.
- **Give the scene a background**, with `setClearColor` or `scene.background`. The canvas is see-through without one, so
  a glow would mix with the page behind it.

### Code from a tutorial

Most three.js tutorials fill the whole window and run their own loop. canvascraft does those parts, so swap them:

| In the tutorial                                  | In a sketch                                       |
| ------------------------------------------------ | ------------------------------------------------- |
| `document.body.appendChild(renderer.domElement)` | Leave it out, pass `canvas` and `context`         |
| `window.addEventListener("resize", …)`           | The `resize` hook                                 |
| `setPixelRatio(window.devicePixelRatio)`         | `setPixelRatio(1)`                                |
| `requestAnimationFrame` or `setAnimationLoop`    | The `render` hook                                 |
| `THREE.Clock` or `THREE.Timer`                   | `time`, `playhead` and `deltaTime` from the props |
| `mixer.update(delta)`                            | `mixer.setTime(time)`                             |
| `event.clientX / window.innerWidth`              | `pointer.x / width`                               |

With `mixer.setTime(time)`, an animated model follows the sketch's time, so seeking works and recordings get the exact
pose for every frame.

### The hills sketch

<<< ./three/hills.ts

## Clean up

`renderer.dispose()` frees the renderer. Geometries and materials hold GPU memory too, so dispose of the ones you made
in `unload`, like the planet sketch does.

Don't call `renderer.forceContextLoss()`, which some tutorials add here. A hot reload runs your sketch again on the same
canvas and context, so once that context is lost, the new version can't draw.
