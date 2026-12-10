<script setup>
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
import {defineSketch} from "@canvascraft/core"
import * as THREE from "three"

const cube = defineSketch({
    settings: {context: "webgl2", animate: true, duration: 6},
    sketch: ({canvas, context}) => {
        const renderer = new THREE.WebGLRenderer({canvas, context})
        renderer.setPixelRatio(1)

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
        camera.position.z = 5

        const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial())
        scene.add(mesh)

        return {
            resize: ({canvasWidth, canvasHeight}) => {
                renderer.setSize(canvasWidth, canvasHeight, false)
                camera.aspect = canvasWidth / canvasHeight
                camera.updateProjectionMatrix()
            },
            render: ({playhead}) => {
                mesh.rotation.y = playhead * Math.PI * 2
                renderer.render(scene, camera)
            },
            unload: () => renderer.dispose(),
        }
    },
})
```

| Hook     | What it does with three.js                                                 |
|----------|----------------------------------------------------------------------------|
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

## Clean up

`renderer.dispose()` frees the renderer. Geometries and materials hold GPU memory too, so dispose of the ones you made
in `unload`, like the planet sketch does.
