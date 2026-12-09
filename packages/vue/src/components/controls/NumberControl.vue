<script setup lang="ts">
import { computed } from "vue"

import { field } from "../theme"

import type { IntParam, NumberParam } from "@canvascraft/core"

const { param, value } = defineProps<{ param: NumberParam | IntParam; value: number }>()

const emit = defineEmits<{
  update: [value: number]
  begin: []
  end: []
}>()

const ranged = computed(() => param.min !== undefined && param.max !== undefined)
const step = computed(() => {
  if (param.step !== undefined) return param.step
  if (param.kind === "int") return 1
  return ranged.value ? (param.max! - param.min!) / 100 : "any"
})

const read = (event: Event) => {
  const next = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(next)) emit("update", next)
}
</script>

<template>
  <span style="display: flex; gap: 6px; align-items: center">
    <input
      v-if="ranged"
      type="range"
      :min="param.min"
      :max="param.max"
      :step="step"
      :value="value"
      style="width: 100px"
      @pointerdown="emit('begin')"
      @pointerup="emit('end')"
      @input="read"
      @change="emit('end')"
    />
    <input
      type="number"
      :min="param.min"
      :max="param.max"
      :step="step"
      :value="value"
      :style="{ ...field, width: '64px' }"
      @change="read"
    />
  </span>
</template>
