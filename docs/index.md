---
layout: home

hero:
  name: canvascraft
  tagline: Creative coding in TypeScript. Sketch, animate, tweak and export.
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Examples
      link: /examples/
    - theme: alt
      text: GitHub
      link: https://github.com/Vujovic/canvascraft

features:
  - title: Loops that close
    details: Set a duration and get a playhead from 0 to 1. loopNoise and Record make seamless loops easy.
    link: /guide/animation
  - title: Seeded randomness
    details: The same seed always gives the same piece. Forks keep each part of a piece on its own stream.
    link: /guide/randomness
  - title: Params
    details: Declare each value once with its range. It arrives typed and checked, and the panel gives each one a live control.
    link: /guide/params
  - title: Helpers built in
    details: OKLCH colour, geometry, easing, vectors and sampling, with no extra libraries.
    link: /guide/helpers
  - title: Typed from end to end
    details: Settings, props and params all have types, so your editor knows what's there and catches typos.
    link: /api/
  - title: Plain TypeScript, plus Vue and Svelte
    details: The core and the params panel run in any web page, with or without a framework. @canvascraft/vue and @canvascraft/svelte add a component and a composable.
    link: /guide/vue
---

<script setup>
import hello from "./examples/hello"
</script>

## A whole sketch

This is all it takes: settings, a setup function and a render function. canvascraft sizes the canvas, runs the loop and
hands you everything you need to draw.

<div class="home-demo">

<<< ./examples/hello.ts

<div class="home-demo__sketch">
  <ClientOnly>
    <Sketch :sketch="hello" />
  </ClientOnly>
</div>

</div>

[Get started](/guide/getting-started) to make your own, or see more in the [examples](/examples/).

Need real paper sizes? See [Print and units](/guide/print).
