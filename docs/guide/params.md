# Params

Params are the values in a sketch you want to tweak: how many shapes, how big, which colour. You declare each one with
a starting value and a range, and canvascraft keeps them typed, checked and in one place.

## Declare params

Add a `params` object next to `settings`. The render function gets the current values as `params`.

```ts
import { createRandom, defineSketch, param } from "@canvascraft/core"

const grid = defineSketch({
  settings: { background: "#f4efe6" },
  params: {
    seed: param.seed(1),
    count: param.int(12, { min: 3, max: 30 }),
    size: param.number(0.7, { min: 0.1, max: 1, step: 0.01 }),
  },
  sketch: () => {
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]

    return ({ context, width, height, params }) => {
      const random = createRandom(params.seed)
      const cell = width / params.count

      for (let y = cell / 2; y < height; y += cell) {
        for (let x = cell / 2; x < width; x += cell) {
          context.fillStyle = random.pick(palette)
          context.beginPath()
          context.arc(x, y, (cell / 2) * params.size, 0, Math.PI * 2)
          context.fill()
        }
      }
    }
  },
})
```

`params.count` is typed as a `number` and `params.size` too, so your editor knows what's there.

## Try it

The sliders below change `count` and `size`, and the button picks a new `seed`. Every change redraws the sketch.

<script setup>
import { createRandom, defineSketch, param } from "@canvascraft/core"

const grid = defineSketch({
  settings: { background: "#f4efe6" },
  params: {
    seed: param.seed(1),
    count: param.int(12, { min: 3, max: 30 }),
    size: param.number(0.7, { min: 0.1, max: 1, step: 0.01 }),
  },
  sketch: () => {
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]

    return ({ context, width, height, params }) => {
      const random = createRandom(params.seed)
      const cell = width / params.count

      for (let y = cell / 2; y < height; y += cell) {
        for (let x = cell / 2; x < width; x += cell) {
          context.fillStyle = random.pick(palette)
          context.beginPath()
          context.arc(x, y, (cell / 2) * params.size, 0, Math.PI * 2)
          context.fill()
        }
      }
    }
  },
})

const panel = "position: absolute; left: 12px; bottom: 12px; display: flex; gap: 16px; align-items: center; padding: 8px 12px; border-radius: 8px; background: rgba(255, 255, 255, 0.9); font-size: 14px; color: #264653"
const button = "padding: 2px 10px; border: 1px solid #264653; border-radius: 6px"
</script>

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="grid" v-slot="{ params, setParams }">
      <div :style="panel">
        <label>Count <input type="range" min="3" max="30" :value="params.count" @input="setParams({ count: Number($event.target.value) })" /></label>
        <label>Size <input type="range" min="0.1" max="1" step="0.01" :value="params.size" @input="setParams({ size: Number($event.target.value) })" /></label>
        <button :style="button" @click="setParams({ seed: params.seed + 1 })">New seed</button>
      </div>
    </Sketch>
  </ClientOnly>
</div>

## Kinds of params

| Builder                                   | Value                         |
| ----------------------------------------- | ----------------------------- |
| `param.number(value, { min, max, step })` | A number                      |
| `param.int(value, { min, max })`          | A whole number                |
| `param.boolean(value)`                    | `true` or `false`             |
| `param.color(value)`                      | Any CSS colour                |
| `param.select(value, options)`            | One of `options`              |
| `param.seed(value)`                       | A whole number used as a seed |
| `param.vec2([x, y], { min, max })`        | A point `[x, y]`              |
| `param.text(value)`                       | A string                      |

[See all builders](/api/param-1)

Every builder also takes a `label`, for when the name in code isn't the one you want to show.

## Change params

`createSketch` returns a manager, and `manager.params` holds the values:

```ts
const manager = await createSketch(canvas, grid)

manager.params.set({ count: 20 }) // redraws
manager.params.get("count") // 20
manager.params.reset() // back to the starting values
```

Values are checked when you set them: numbers are kept inside `min` and `max`, and whole numbers are rounded. A value
of the wrong type throws an error.

## Render or reload

By default, a change only runs the render function again. If setup uses a param, for example to place shapes once,
mark it with `reload: true` and a change runs setup again too:

```ts
count: param.int(12, { min: 3, max: 30, reload: true })
```

Seeds reload by default, since setup usually builds from them.
