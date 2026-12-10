<script setup lang="ts">
import { Sketch } from "@canvascraft/vue"
import { ref } from "vue"
import { sketches } from "./sketches"

const names = ["dots", "shader", "grid"] as const
const current = ref<(typeof names)[number]>("grid")
</script>

<template>
  <nav class="tabs">
    <button
      v-for="name in names"
      :key="name"
      type="button"
      :class="{ active: current === name }"
      @click="current = name"
    >
      {{ name }}
    </button>
    <a href="/plain.html">Plain JS</a>
  </nav>

  <main class="stage">
    <Sketch v-if="current === 'dots'" :sketch="sketches.dots.sketch" :settings="sketches.dots.settings" panel />
    <Sketch
      v-else-if="current === 'shader'"
      :sketch="sketches.shader.sketch"
      :settings="sketches.shader.settings"
      panel
    />
    <Sketch v-else :sketch="sketches.grid" panel />
  </main>
</template>

<style>
html,
body,
#app {
  margin: 0;
  height: 100%;
}

#app {
  display: flex;
  flex-direction: column;
  background: #2a2a2e;
}

.tabs {
  display: flex;
  gap: 6px;
  padding: 8px 12px;
}

.tabs button,
.tabs a {
  padding: 4px 12px;
  border: 1px solid #555;
  border-radius: 6px;
  background: transparent;
  color: #ddd;
  font:
    13px system-ui,
    sans-serif;
  text-decoration: none;
  cursor: pointer;
}

.tabs button.active {
  background: #eee;
  color: #111;
}

.stage {
  flex: 1;
  min-height: 0;
}
</style>
