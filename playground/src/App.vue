<script setup lang="ts">
import { Sketch, SketchControls } from "@canvascraft/vue"
import { ref } from "vue"
import { sketches } from "./sketches"

const names = ["dots", "shader", "grid"] as const
const current = ref<(typeof names)[number]>("grid")

const valueOf = (event: Event) => Number((event.target as HTMLInputElement).value)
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
  </nav>

  <main class="stage">
    <Sketch v-if="current === 'dots'" :sketch="sketches.dots.sketch" :settings="sketches.dots.settings">
      <template #default="controls"><SketchControls :controls /></template>
    </Sketch>
    <Sketch v-else-if="current === 'shader'" :sketch="sketches.shader.sketch" :settings="sketches.shader.settings">
      <template #default="controls"><SketchControls :controls /></template>
    </Sketch>
    <Sketch v-else :sketch="sketches.grid">
      <template #default="controls">
        <!-- temp -->
        <div class="params">
          <label>
            seed
            <input type="number" :value="controls.params.seed" @input="controls.setParams({ seed: valueOf($event) })" />
          </label>
          <label>
            count
            <input
              type="range"
              min="2"
              max="40"
              :value="controls.params.count"
              @input="controls.setParams({ count: valueOf($event) })"
            />
          </label>
          <label>
            jitter
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              :value="controls.params.jitter"
              @input="controls.setParams({ jitter: valueOf($event) })"
            />
          </label>
        </div>
        <SketchControls :controls />
      </template>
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
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
  gap: 14px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgb(20 20 20 / 0.85);
  color: #eee;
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
