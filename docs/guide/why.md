# Why canvascraft

You can draw on a plain `<canvas>` with nothing else. canvascraft takes care of the problems that come up once you do it
for real. This page lists them by topic.

## Animation

You can animate a plain canvas with `requestAnimationFrame`, but then these problems are yours to solve.

- **Speed depends on the screen.** `requestAnimationFrame` runs at the screen's refresh rate, so on a 120 Hz screen,
  motion that moves a bit every frame runs twice as fast as on a 60 Hz one. canvascraft gives you `time` and
  `playhead`, which run at the same speed everywhere, and keeps to your `fps`.
- **Loops drift.** Getting a loop to end exactly where it started takes careful bookkeeping. `playhead` always goes
  from exactly 0 to 1.
- **Recordings stutter.** Screen recorders drop frames when the computer is busy. `record()` renders every frame one by
  one, however long each takes, so the result is smooth at exactly your `fps`.
- **Pausing needs bookkeeping.** Stopping and restarting a loop without a jump in time takes extra code. Here it's
  Space, or `pause()` and `play()`.
- **Canvases look blurry.** A canvas has to be sized for the screen's pixel ratio and resized with its parent to stay
  sharp. canvascraft does both for you.

## Randomness

`Math.random()` works for quick experiments, but it falls short once you want to keep what you make.

- **It can't be seeded.** Every run looks different, and a result you liked is gone after a reload. `createRandom(seed)`
  gives the same numbers for the same seed, every time.
- **It has no noise.** Smooth randomness needs a noise function, which you'd have to find or write. Every generator
  comes with 1D to 4D simplex noise.
- **Loops need extra work.** Noise that loops with an animation takes 4D noise and some maths. `loopNoise` does it in
  one call.
- **One change reshuffles everything.** With a single stream of numbers, drawing one more star moves every mountain.
  `random.fork("stars")` gives each part of a piece its own stream.

## Params

The values you tweak, like a count, a size or a colour, usually end up as loose variables.

- **They're scattered.** Here they're declared in one place, with their ranges, next to the settings.
- **Nothing checks them.** A slider can send 31 when the most is 30, or 12.5 when you need a whole number. Params are
  kept in range and rounded before your sketch sees them.
- **Their types drift.** `params.count` is typed from its declaration, so a typo or a wrong type fails in your editor.
- **Redraws are manual.** Changing a param redraws the sketch, and params marked `reload` run setup again.

## Export

A canvas can save one PNG with a few lines of code. Everything past that is up to you.

- **One frame is all you get.** ⌘/Ctrl+E exports a frame as PNG, JPEG or WebP at any size you choose with
  `exportPixelRatio`, or as an SVG for pen plotters and print.
- **Animations are hard to save.** ⌘/Ctrl+Shift+E records a whole loop as an MP4 video, with sound if the
  sketch has a track. It can also save a looping GIF, or every frame as an image in a zip.
- **A good result is easy to lose.** Each export can save its params as JSON next to the image, so you can always make
  it again.

## Helpers

Creative coding leans on the same handful of functions, and most projects copy them in from somewhere.

- **Maths:** `lerp`, `mapRange`, `clamp`, `smoothstep`, `pingPong` and more.
- **Easing:** all the common curves, in, out and in-out.
- **Colour:** mixing, palettes and lightness shifts in OKLCH, so blends don't go muddy.
- **Geometry:** smoothing paths, hatching shapes and clipping lines, ready for pen plotters.
- **Sampling:** grids and evenly scattered points with `poissonDisk`.

All of it is in the package, with no other dependencies.

## TypeScript

Canvas code in TypeScript often means casting and guessing.

- **The context is typed for you.** Set `context: "webgl2"` and `context` is a `WebGL2RenderingContext`, without a
  cast.
- **Everything is documented.** Hover any function, setting or prop in your editor to see what it does.

## Print

Screens think in pixels. Paper doesn't.

- **Draw in real units.** Set `dimensions: "A4"` and `units: "mm"`, and `width` is 210.
- **Export at print resolution.** `pixelsPerInch: 300` makes the export sharp enough for print, while the preview still
  fits the screen.
- **Bleed is built in.** Add `bleed` and canvascraft extends the page and tells you where the trim is.
