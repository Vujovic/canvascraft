<script setup lang="ts">
import { computed, ref, shallowRef, type CSSProperties } from "vue"
import type { SketchControls } from "./use-sketch"

const { controls } = defineProps<{ controls: SketchControls }>()

const progress = ref(0)
const recording = shallowRef<AbortController>()

const state = computed(() => controls.state)
const loops = computed(() => Number.isFinite(state.value.duration) && state.value.totalFrames > 0)
const busy = computed(() => state.value.exporting || state.value.recording)
const maxTime = computed(() => (state.value.totalFrames - 1) / state.value.fps)

const scrub = (event: Event) => {
  controls.pause()
  controls.seek(Number((event.target as HTMLInputElement).value))
}

const save = () => {
  controls.exportFrame().catch(console.error)
}

const record = async () => {
  if (recording.value) {
    recording.value.abort()
    return
  }
  const controller = new AbortController()
  recording.value = controller
  progress.value = 0
  try {
    await controls.record({ signal: controller.signal, onProgress: (p) => (progress.value = p) })
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError")) console.error(err)
  } finally {
    recording.value = undefined
  }
}

const onRecordClick = () => {
  void record()
}

const bar: CSSProperties = {
  position: "absolute",
  left: "50%",
  bottom: "12px",
  transform: "translateX(-50%)",
  display: "flex",
  gap: "8px",
  alignItems: "center",
  padding: "6px 8px",
  borderRadius: "10px",
  background: "rgb(20 20 20 / 0.85)",
  color: "#eee",
  font: "12px/1.2 system-ui, sans-serif",
  userSelect: "none",
}

const button: CSSProperties = {
  font: "inherit",
  color: "inherit",
  background: "rgb(255 255 255 / 0.1)",
  border: "1px solid rgb(255 255 255 / 0.15)",
  borderRadius: "6px",
  padding: "4px 10px",
  cursor: "pointer",
}
</script>

<template>
  <div class="canvascraft-controls" :style="bar">
    <button v-if="state.animate" type="button" :style="button" :disabled="busy" @click="controls.togglePlay()">
      {{ state.playing ? "Pause" : "Play" }}
    </button>

    <input
      v-if="loops"
      type="range"
      min="0"
      :max="maxTime"
      :step="1 / state.fps"
      :value="state.time"
      :disabled="busy"
      style="width: 160px"
      @input="scrub"
    />

    <span v-if="state.animate" style="min-width: 9ch; font-variant-numeric: tabular-nums; opacity: 0.8">
      {{ state.frame }}{{ loops ? ` / ${state.totalFrames}` : "" }}
    </span>

    <button type="button" :style="button" :disabled="busy" @click="save">Export</button>

    <button v-if="loops" type="button" :style="button" :disabled="state.exporting && !recording" @click="onRecordClick">
      {{ recording ? `Cancel · ${Math.round(progress * 100)}%` : "Record" }}
    </button>
  </div>
</template>
