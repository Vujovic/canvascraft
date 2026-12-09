<script setup lang="ts">
import { computed } from "vue"

import { button, colors } from "./theme"
import PanelIcon from "./icons/IconPanel.vue"

import type { SketchControls } from "../composables/use-sketch"

const { controls } = defineProps<{ controls: SketchControls }>()

const state = computed(() => controls.state)
const loops = computed(() => Number.isFinite(state.value.duration) && state.value.totalFrames > 0)
const busy = computed(() => state.value.exporting || state.value.recording)
const maxTime = computed(() => (state.value.totalFrames - 1) / state.value.fps)

const scrub = (event: Event) => {
  controls.pause()
  controls.seek(Number((event.target as HTMLInputElement).value))
}
</script>

<template>
  <div
    v-if="state.animate"
    :style="{
      display: 'flex',
      gap: '8px',
      alignItems: 'center',
      padding: '8px 12px',
      borderTop: `1px solid ${colors.border}`,
    }"
  >
    <button type="button" :disabled="busy" :style="button(busy)" @click="controls.togglePlay()">
      <PanelIcon :name="state.playing ? 'pause' : 'play'" :size="14" />
      {{ state.playing ? "Pause" : "Play" }}
    </button>
    <input
      v-if="loops"
      type="range"
      aria-label="Time"
      min="0"
      :max="maxTime"
      :step="1 / state.fps"
      :value="state.time"
      :disabled="busy"
      style="flex: 1; min-width: 80px"
      @input="scrub"
    />
    <span :style="{ minWidth: '9ch', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: colors.muted }">
      {{ state.frame + 1 }}{{ loops ? ` / ${state.totalFrames}` : "" }}
    </span>
  </div>
</template>
