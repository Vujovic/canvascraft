<script setup lang="ts">
import { Sketch, SketchControls } from "@canvascraft/vue"
import { ref } from "vue"
import { sketches } from "./sketches"
import { params } from "./sketches/grid-params"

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

    <div v-if="current === 'grid'" class="params">
      <label>seed <input v-model.number="params.seed" type="number" /></label>
      <label>count <input v-model.number="params.count" type="range" min="2" max="40" /></label>
      <label>jitter <input v-model.number="params.jitter" type="range" min="0" max="1" step="0.01" /></label>
    </div>
  </nav>

  <main class="stage">
    <Sketch v-if="current === 'dots'" :sketch="sketches.dots.sketch" :settings="sketches.dots.settings">
      <template #default="controls"><SketchControls :controls /></template>
    </Sketch>
    <Sketch v-else-if="current === 'shader'" :sketch="sketches.shader.sketch" :settings="sketches.shader.settings">
      <template #default="controls"><SketchControls :controls /></template>
    </Sketch>
    <Sketch v-else :sketch="sketches.grid.sketch" :settings="sketches.grid.settings">
      <template #default="controls"><SketchControls :controls /></template>
    </Sketch>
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

.tabs button {
  padding: 4px 12px;
  border: 1px solid #555;
  border-radius: 6px;
  background: transparent;
  color: #ddd;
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

.params {
  display: flex;
  gap: 14px;
  margin-left: 12px;
  color: #ddd;
  font: 12px system-ui;
}

.params label {
  display: flex;
  gap: 6px;
  align-items: center;
}

.params input[type="number"] {
  width: 60px;
}
</style>
