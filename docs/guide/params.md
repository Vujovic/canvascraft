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

This is the same sketch with `panel` turned on. canvascraft reads the params and builds a control for each one: a
slider for `count` and `size`, and a field with a Random button for `seed`. Click the **+** to open it. Every change
redraws the sketch.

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
</script>

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="grid" panel />
  </ClientOnly>
</div>

The panel's **Settings** section has undo, redo, save, reset and export buttons, and the keyboard icon lists the
hotkeys. The [Params panel](./panel) page shows how to add it to your own pages.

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

## Keep, undo and save

Params survive a reload. When you change a value and reload the page, or your dev server hot reloads the sketch, it
starts where you left off. If you change a param's starting value in the code, the new value wins. The values are kept
per tab, and they're gone when you close it.

Every change can be undone:

```ts
manager.params.set({ count: 20 })
manager.history.undo() // back to 12
manager.history.redo() // 20 again
```

To keep a set of values you like, save it, then revert to it after you've wandered off. A revert can be undone too,
and the saved copy is still there after you close the tab:

```ts
manager.history.save()
manager.params.set({ count: 5 })
manager.history.revert() // back to the saved values
```

All four have hotkeys: ⌘/Ctrl+Z undoes, ⌘/Ctrl+Shift+Z redoes, ⌘/Ctrl+S saves and ⌘/Ctrl+Alt+Z reverts.

Values are kept by the sketch's `name`, so give each sketch its own when you have several on a page. To keep nothing at
all, set `persistParams: false`:

```ts
const grid = defineSketch({
  settings: { name: "grid", persistParams: false },
  params: { count: param.int(12, { min: 3, max: 30 }) },
  sketch: () => () => {},
})
```
