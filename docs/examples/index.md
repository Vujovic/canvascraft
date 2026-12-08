---
aside: false
---

<script setup>
import { SketchControls } from "@canvascraft/vue"
import contours from "./contours"
import easing from "./easing"
import flow from "./flow"
import forks from "./forks"
import garden from "./garden"
import hatching from "./hatching"
import loop from "./loop"
import palettes from "./palettes"
import shader from "./shader"

const panel =
  "position: absolute; left: 12px; bottom: 12px; display: flex; gap: 16px; align-items: center; padding: 8px 12px; border-radius: 8px; background: rgba(255, 255, 255, 0.9); font-size: 14px; color: #264653"
const button = "padding: 2px 10px; border: 1px solid #264653; border-radius: 6px"
</script>

# Examples

Each example shows off one thing canvascraft does for you. Click a card to see it bigger, with its full source.

_Under each sketch, a **How it's made** box walks through the drawing itself: the maths, the shapes and the colour
choices. It's there if you're curious. Apart from the helpers it calls, none of it is canvascraft, so you can skip it
and still use everything on this page._

<div class="examples-grid">
  <ExampleCard :sketch="loop" title="Perfect loop" tag="loopNoise" href="#perfect-loop" />
  <ExampleCard :sketch="garden" title="Poisson garden" tag="poissonDisk" href="#poisson-garden" />
  <ExampleCard :sketch="flow" title="Flow field" tag="params" href="#flow-field" />
  <ExampleCard :sketch="hatching" title="Plotter hatching" tag="units: mm" href="#plotter-hatching" />
  <ExampleCard :sketch="palettes" title="OKLCH palettes" tag="color" href="#oklch-palettes" />
  <ExampleCard :sketch="easing" title="Easing gallery" tag="easing" href="#easing-gallery" />
  <ExampleCard :sketch="forks" title="Forked randomness" tag="random.fork" href="#forked-randomness" />
  <ExampleCard :sketch="shader" title="Shader" tag="webgl2" href="#shader" />
  <ExampleCard :sketch="contours" title="Living terrain" tag="hover me" href="#living-terrain" />
</div>

## Perfect loop

Wobbly rings that loop forever without a jump. `random.loopNoise` walks in a circle through noise as `playhead` goes
from 0 to 1, so the last frame leads straight back into the first. Press Record to save the 4-second loop.

<div style="height: 480px">
  <ClientOnly>
    <Sketch :sketch="loop" v-slot="controls">
      <SketchControls :controls="controls" />
    </Sketch>
  </ClientOnly>
</div>

::: details How it's made

**The outline.** Each ring is 160 points around a circle. For every point, the sketch reads noise at that point's spot
on a circle, `(cos, sin)`, and pushes the point in or out by that amount. Because the noise is read on a circle, the
last point lands back on the first, so the outline closes without a seam.

**The loop.** `loopNoise` adds time the same way. As `playhead` goes from 0 to 1, it walks once around a small circle
inside the noise, so the last frame is the same as the first. The `0.6` sets the size of that circle: bigger means more
movement in each loop.

**Seven rings, one noise.** Each ring adds its index to `x`, so it reads a nearby part of the noise. The rings move
alike but never quite match.

**Even colours.** Every ring uses the same OKLCH lightness and chroma and only turns the hue by 20°. In OKLCH, equal
lightness looks equally bright, so no ring stands out.

**Where canvascraft helped.** `loopNoise` does the circle-in-noise maths for you, so a perfect loop is one call.
Setting `duration` gives you `playhead`, so the sketch never counts time itself. And Record renders every frame at
exactly 60 fps, however slow the drawing is, so the saved loop never stutters.

:::

<<< ./loop.ts

## Poisson garden

A meadow where no two flowers touch. `poissonDisk` scatters points evenly, with none closer than `minDistance`, so it
looks natural without the clumps that plain random points make. Each flower fits in half that distance. The colours come
from `color.scale`, which spreads four colours into a six-colour palette.

<div style="height: 480px">
  <ClientOnly>
    <Sketch :sketch="garden" />
  </ClientOnly>
</div>

::: details How it's made

**Spacing.** `spacing` is 8% of the shorter side, and `poissonDisk` keeps every pair of points at least that far apart.
A flower's radius is at most 45% of the spacing, so two neighbours together take up 90% of the gap at most, and they
never touch.

**Petals.** Each flower has 5 to 8 petals. A petal is a thin ellipse, moved half a petal out from the centre and turned
to the same angle, so it points outward. Every flower gets a random starting angle, so the petals don't all line up, and
a size from 60% to 100% of the largest.

**The centre.** A small dark dot is drawn last, so it sits on top of the petals and hides where they meet.

**The same garden every time.** All the randomness comes from `createRandom("garden")`. The generator is made inside
render, so every redraw starts from the same seed and gives the same garden. Change `"garden"` to any other text for a
new one.

**Where canvascraft helped.** Even scattering is one call to `poissonDisk`, with no grid or retry logic of your own.
`createRandom` makes the garden repeatable from a seed, and `color.scale` builds the palette from four colours. The
canvas follows its parent's size and pixel ratio, and the sketch redraws on resize without any code for it.

:::

<<< ./garden.ts

## Flow field

Hundreds of lines drifting along an invisible current. The sketch declares three params, a seed, a line count and a
smoothing switch, and the controls below change them live. Each change redraws the sketch with the new values,
already typed and checked. Turn off **Smooth** to see the raw paths before `geometry.chaikin` rounds them.

<div style="height: 480px">
  <ClientOnly>
    <Sketch :sketch="flow" v-slot="{ params, setParams }">
      <div :style="panel">
        <label>Lines <input type="range" min="50" max="800" :value="params.lines" @input="setParams({ lines: Number($event.target.value) })" /></label>
        <label><input type="checkbox" :checked="params.smooth" @change="setParams({ smooth: $event.target.checked })" /> Smooth</label>
        <button :style="button" @click="setParams({ seed: params.seed + 1 })">New seed</button>
      </div>
    </Sketch>
  </ClientOnly>
</div>

::: details How it's made

**The current.** Noise gives every spot on the canvas a smooth value. The sketch turns that value into an angle, so
nearby spots point in nearly the same direction. That's the invisible current.

**A line.** Each line starts at a random spot and takes 20 steps. Every step reads the angle where the line is now and
moves 3% of the canvas that way. Lines that start near each other follow the same current, which is why they bunch
into streams.

**Smoothing.** Big steps make sharp corners. `geometry.chaikin` cuts each corner off, three times over, until the line
looks drawn by hand. It doesn't move the start or the end.

**Colour.** The hue comes from where a line starts, from left to right, so the colours blend across the canvas. The
lines are slightly see-through, so crossings look denser.

**Where canvascraft helped.** The three params are declared once, with their ranges, and arrive in render typed and
checked: `params.lines` is a whole number between 50 and 800, whatever the slider sends. `setParams` redraws the sketch
by itself. Seeded noise comes from the same `random` as everything else, and smoothing is one call to `chaikin`.

:::

<<< ./flow.ts

## Plotter hatching

Overlapping shapes filled with fine lines, cut to a circle, ready for a pen plotter. The sketch draws on an A4 page in
millimetres, so the 80 mm circle and the 0.3 mm pen are real sizes on paper. `geometry.hatchPolygon` fills each shape
with lines and `geometry.clipPolylinesToCircle` cuts them to the circle. Press ⌘/Ctrl+S on it for a 300 DPI PNG.

<div style="height: 560px">
  <ClientOnly>
    <Sketch :sketch="hatching" />
  </ClientOnly>
</div>

::: details How it's made

**Real units.** With `dimensions: "A4"` and `units: "mm"`, `width` is 210 and `height` is 297, and canvascraft scales
the canvas to fit the screen. So every number in the sketch is in millimetres: the circle's radius is 80, the gaps
between hatch lines are 1.2 to 3, and `lineWidth` is the width of the pen.

**Shapes.** Fourteen regular polygons, each with 3 to 6 corners, a random size and a random turn. Their centres come
from `random.insideCircle`, so they spread across the circle and spill over its edge.

**Hatching.** Each shape gets lines at its own angle and spacing. Where two shapes overlap, their lines cross, so the
overlaps read darker without any shading.

**One pen, one colour.** Everything is drawn as lines: outlines, hatching and the circle. There are no fills, because a
plotter can only draw lines. Cutting to the circle happens last, on all the lines at once.

**Where canvascraft helped.** You draw in millimetres and canvascraft handles the rest: it fits the page to the
screen for the preview and exports it at 300 pixels per inch. Hatching a shape and clipping lines to a circle are fiddly
geometry, and here each is one call.

:::

<<< ./hatching.ts

## OKLCH palettes

Two colours, blended two ways. The top strip mixes their red, green and blue numbers, and goes dark and muddy in the
middle. The second uses `color.gradient`, which blends in OKLab, so the lightness changes evenly the whole way. Below
it, `color.scale` picks seven colours along the blend and `color.adjust` makes each one lighter and darker. Pick any
two colours to try it.

<div style="height: 560px">
  <ClientOnly>
    <Sketch :sketch="palettes" v-slot="{ params, setParams }">
      <div :style="panel">
        <label>From <input type="color" :value="params.from" @input="setParams({ from: $event.target.value })" /></label>
        <label>To <input type="color" :value="params.to" @input="setParams({ to: $event.target.value })" /></label>
      </div>
    </Sketch>
  </ClientOnly>
</div>

::: details How it's made

**Why RGB goes muddy.** Halfway between rose `(225, 29, 72)` and green `(22, 163, 74)` is `(124, 96, 73)`, a dark
brown. Our eyes don't see the three numbers as equally bright, so averaging them gives a colour darker than either end.

**What OKLab does instead.** OKLab describes a colour by how light it looks and how it leans: green to red, and blue
to yellow. Blending those values keeps the lightness changing at an even pace, so the middle is as bright as the ends.
`color.mix` and `color.gradient` both work this way.

**Shades that match.** `color.adjust(base, { l: 0.1 })` adds 0.1 to the OKLCH lightness. Equal steps in that number
look like equal steps to the eye, whatever the hue, so every column gets lighter and darker at the same rate.

**Drawing the strips.** Each strip is one thin rectangle per pixel column, each filled with the colour at that point
along the blend.

**Where canvascraft helped.** OKLab mixing, palettes and lightness shifts are built in, with no colour library to
add. `color.parse` and `color.toCss` read and write any CSS colour, and `param.color` gives the sketch typed colour
params that the pickers can change.

:::

<<< ./palettes.ts

## Easing gallery

Seven dots crossing at the same time, each with its own easing. Linear moves at one steady speed. The others start
slow, end slow or both, and Back overshoots a little. The small graph beside each name is the curve itself. Switch
between **in**, **out** and **inOut** to compare the three forms.

<div style="height: 480px">
  <ClientOnly>
    <Sketch :sketch="easing" v-slot="{ params, setParams }">
      <div :style="panel">
        <label v-for="form in ['in', 'out', 'inOut']" :key="form">
          <input type="radio" name="easing-form" :checked="params.form === form" @change="setParams({ form })" /> {{ form }}
        </label>
      </div>
    </Sketch>
  </ClientOnly>
</div>

::: details How it's made

**One timeline for all.** `pingPong(playhead)` turns the 3-second loop into a value that goes from 0 to 1 and back.
Every dot gets the same value, so they all leave and arrive together. Only the way they move in between differs.

**Easing.** An easing function takes that 0 to 1 and bends it. `easeInCubic(0.5)` is `0.125`, so halfway through the
time, the dot is only an eighth of the way along. The dot's position on its track is `ease(t)` times the track's
length.

**The graphs.** Each small graph plots the same function: time runs left to right and the position goes up. A straight
diagonal is linear, a slow start curves along the bottom first, and Back dips below the line before it rises.

**The form.** The select param picks one of the three forms in every family, so one control changes all seven rows.

**Where canvascraft helped.** All the common easing curves ship with the package, and `pingPong` turns the loop's
`playhead` into a there-and-back motion. `param.select` types `params.form` as `"in" | "out" | "inOut"`, so a typo is
caught before the page even runs.

:::

<<< ./easing.ts

## Forked randomness

A night sky over the mountains. Drag the **Stars** slider and the sky fills up, but the mountains stay put, because
stars and mountains each draw from their own `random.fork`. Turn **Fork** off and try again: now they share one
sequence, so every extra star reshuffles the ridges.

<div style="height: 480px">
  <ClientOnly>
    <Sketch :sketch="forks" v-slot="{ params, setParams }">
      <div :style="panel">
        <label>Stars <input type="range" min="0" max="400" :value="params.stars" @input="setParams({ stars: Number($event.target.value) })" /></label>
        <label><input type="checkbox" :checked="params.fork" @change="setParams({ fork: $event.target.checked })" /> Fork</label>
      </div>
    </Sketch>
  </ClientOnly>
</div>

::: details How it's made

**Why the mountains move.** A seeded generator hands out numbers in a fixed order. The stars take the first ones, three
per star, and the mountains take what comes after. Add one star and the mountains start three numbers later, so every
ridge gets different values.

**What a fork does.** `random.fork("stars")` makes a new generator from the seed and the name `"stars"`. It has its own
sequence, so how many numbers the stars use makes no difference to `random.fork("mountains")`. The same seed and
name always give the same fork.

**The ridges.** Each ridge is one filled shape: up from the bottom left, along a line of noise, and down at the right.
A random offset picks where in the noise each ridge starts, and a random height sets how tall its peaks are. Those
draws are the numbers that shift without a fork.

**Depth.** The four ridges get colours from `color.scale`, from a pale blue at the back to near black at the front.
Paler and lower in the back reads as farther away.

**Where canvascraft helped.** `random.fork` gives each part of a piece its own repeatable stream, from a single
seed. Without it, you'd keep track of several seeds yourself. The palette comes from `color.scale`, and the slider and
switch are plain typed params.

:::

<<< ./forks.ts

## Shader

Slow, swirling clouds drawn entirely on the GPU. The sketch uses a `webgl2` context, and its params feed straight into
the shader: drag **Warp** to stir the clouds harder, or pick two new colours. It loops every 6 seconds, so Record saves
a seamless clip.

<div style="height: 480px">
  <ClientOnly>
    <Sketch :sketch="shader" v-slot="{ params, setParams }">
      <div :style="panel">
        <label>Warp <input type="range" min="0" max="6" step="0.1" :value="params.warp" @input="setParams({ warp: Number($event.target.value) })" /></label>
        <label>Deep <input type="color" :value="params.colorA" @input="setParams({ colorA: $event.target.value })" /></label>
        <label>Light <input type="color" :value="params.colorB" @input="setParams({ colorB: $event.target.value })" /></label>
      </div>
    </Sketch>
  </ClientOnly>
</div>

::: details How it's made

**One triangle.** The vertex shader draws a single triangle bigger than the canvas. The fragment shader then runs once
for every pixel and decides its colour.

**Noise, layered.** `noise` gives smooth random values on a grid, and `fbm` adds five layers of it, each twice as
fine and half as strong. That's what makes the cloudy detail.

**Domain warping.** Instead of reading `fbm` at the pixel's own spot, the shader first reads two other `fbm` values
and uses them to push that spot around. `warp` sets how far. At 0 you get plain clouds; turn it up and they curl into
swirls.

**The loop.** The push also gets an offset that travels once around a small circle as `playhead` goes from 0 to 1.
The end of the circle is its start, so the last frame leads straight back into the first.

**Params as uniforms.** Every frame, the render function sends `warp` and both colours to the shader. `color.parse`
returns red, green and blue from 0 to 1, which is exactly what a `vec3` uniform wants.

**Where canvascraft helped.** `context` is typed as a `WebGL2RenderingContext`, so your editor knows every GL call.
canvascraft sizes the canvas, sets the viewport before each frame, runs the loop and gives you `playhead`. Params work
just like in 2D. Export and Record work too, and the `unload` hook is where the program gets freed.

:::

<<< ./shader.ts

## Living terrain

A topographic map you can shape. Move the pointer over it and a hill rises underneath, with the contour lines bending
around it as you go. This one is just for fun: no new feature, only canvascraft's pieces put together.

<div style="height: 560px">
  <ClientOnly>
    <Sketch :sketch="contours" />
  </ClientOnly>
</div>

::: details How it's made

**The land.** Every point on a fine grid gets a height from `noise2D`, plus a little finer noise for roughness. Where
the pointer is, the sketch adds a hill: a bump that's tallest under the pointer and fades away over about a tenth of
the canvas.

**Contour lines.** A contour joins all the points at one height. For each of 24 heights, the sketch looks at every
grid square: if the height falls between two of its corners, the line crosses that edge. Joining the crossings, square
by square, traces the whole line. This is called marching squares.

**Smooth, not blocky.** A line doesn't cross an edge at its middle. It crosses where the height would be if it changed
evenly between the two corners. That one step turns a staircase into a smooth curve.

**Map style.** Every fourth line is drawn thicker, like the index lines on a real map. Colours run from deep purple at
the lowest level to pale gold at the top, along a five-stop `color.gradient`.

**Where canvascraft helped.** The sketch isn't animated, so it only draws when something changes: each pointer move
calls `requestRender()` for one new frame. The setup function gets the `canvas` to listen on, and the `unload` hook
removes the listeners again. Noise, the gradient and canvas sizing are built in, which left the sketch free for the fun
part: about 40 lines of marching squares.

:::

<<< ./contours.ts
