<script setup lang="ts">
import { Sketch } from "@canvascraft/vue"
import loop from "../examples/loop"
</script>

<template>
  <div class="hero-sketch">
    <ClientOnly>
      <Sketch :sketch="loop" />
    </ClientOnly>
  </div>
</template>

<style scoped>
.hero-sketch {
  position: relative;
  z-index: 1;
  overflow: hidden;
  width: 100%;
  height: 100%;
  border-radius: 24px;
}

@media (min-width: 960px) {
  .hero-sketch {
    width: 22rem;
    height: 22rem;
  }
}
</style>
