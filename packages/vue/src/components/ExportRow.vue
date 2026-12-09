<script setup lang="ts">
import { computed, ref, shallowRef } from "vue"

import PanelSelect from "./PanelSelect.vue"

import { button, group, groupLabel } from "./theme"
import PanelIcon from "./icons/IconPanel.vue"

import type { SketchControls } from "../composables/use-sketch"
import type { ImageEncoding, RecordFormat } from "@canvascraft/core"

const { controls } = defineProps<{ controls: SketchControls }>()

const formats: { value: ImageEncoding; label: string }[] = [
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WebP" },
  { value: "image/svg+xml", label: "SVG" },
]
const recordFormats: { value: RecordFormat; label: string }[] = [
  { value: "zip", label: "ZIP" },
  { value: "gif", label: "GIF" },
]

const picked = ref<{ encoding?: ImageEncoding; exportPixelRatio?: number; recordFormat?: RecordFormat }>({})
const encoding = computed(() => picked.value.encoding ?? controls.state.encoding)
const scale = computed(() => picked.value.exportPixelRatio ?? controls.state.exportPixelRatio)
const recordFormat = computed(() => picked.value.recordFormat ?? controls.state.recordFormat)
const scales = computed(() => [...new Set([1, 2, 4, controls.state.exportPixelRatio])].sort((a, b) => a - b))

const progress = ref(0)
const recording = shallowRef<AbortController>()

const loops = computed(() => Number.isFinite(controls.state.duration) && controls.state.totalFrames > 0)
const busy = computed(() => controls.state.exporting || controls.state.recording)

const exportFrame = () => {
  controls.exportFrame({ encoding: encoding.value, exportPixelRatio: scale.value }).catch(() => {})
}

const record = () => {
  if (recording.value) {
    recording.value.abort()
    return
  }
  const controller = new AbortController()
  recording.value = controller
  progress.value = 0
  controls
    .record({
      encoding: encoding.value,
      exportPixelRatio: scale.value,
      recordFormat: recordFormat.value,
      signal: controller.signal,
      onProgress: (p) => (progress.value = p),
    })
    .catch(() => {})
    .finally(() => (recording.value = undefined))
}
</script>

<template>
  <div :style="group">
    <span :style="groupLabel">Export frame</span>
    <div style="display: flex; gap: 4px">
      <button type="button" :disabled="busy" :style="{ ...button(busy), flex: 1 }" @click="exportFrame">
        <PanelIcon name="download" :size="14" />
        Export
      </button>
      <PanelSelect
        aria-label="Image format"
        :options="formats.map((f) => f.label)"
        :selected="formats.findIndex((f) => f.value === encoding)"
        @choose="(index) => (picked = { ...picked, encoding: formats[index]?.value })"
      />
      <PanelSelect
        aria-label="Scale"
        :options="scales.map((s) => `${s}×`)"
        :selected="scales.indexOf(scale)"
        @choose="(index) => (picked = { ...picked, exportPixelRatio: scales[index] })"
      />
    </div>
  </div>
  <div v-if="loops" :style="group">
    <span :style="groupLabel">Export animation</span>
    <div style="display: flex; gap: 4px">
      <button
        type="button"
        :disabled="controls.state.exporting && !recording"
        :style="{ ...button(controls.state.exporting && !recording), flex: 1 }"
        @click="record"
      >
        <PanelIcon name="record" :size="14" />
        {{ recording ? `Cancel · ${Math.round(progress * 100)}%` : "Record" }}
      </button>
      <PanelSelect
        aria-label="Record format"
        :options="recordFormats.map((f) => f.label)"
        :selected="recordFormats.findIndex((f) => f.value === recordFormat)"
        @choose="(index) => (picked = { ...picked, recordFormat: recordFormats[index]?.value })"
      />
    </div>
  </div>
</template>
