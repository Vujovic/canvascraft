<script setup lang="ts">
import type { Vec2Param } from "@canvascraft/core"
import { computed } from "vue"
import { colors, field } from "../theme"

const { param, value } = defineProps<{ param: Vec2Param; value: [x: number, y: number] }>()

const emit = defineEmits<{
  update: [value: [x: number, y: number]]
  begin: []
  end: []
}>()

const ranged = computed(() => param.min !== undefined && param.max !== undefined)
const span = computed(() => (param.max ?? 1) - (param.min ?? 0))
const percent = (v: number) => `${((v - (param.min ?? 0)) / span.value) * 100}%`

const drag = (event: PointerEvent) => {
  const pad = event.currentTarget as HTMLElement
  if (event.type === "pointerdown") {
    pad.setPointerCapture(event.pointerId)
    emit("begin")
  } else if (!pad.hasPointerCapture(event.pointerId)) {
    return
  }
  const box = pad.getBoundingClientRect()
  const at = (offset: number, size: number) => (param.min ?? 0) + Math.min(Math.max(offset / size, 0), 1) * span.value
  emit("update", [at(event.clientX - box.left, box.width), at(event.clientY - box.top, box.height)])
}

const type = (index: 0 | 1, event: Event) => {
  const input = event.target as HTMLInputElement
  const next = Number(input.value)
  if (Number.isFinite(next)) emit("update", index === 0 ? [next, value[1]] : [value[0], next])
  input.value = String(value[index])
}
</script>

<template>
  <span style="display: flex; gap: 6px; align-items: center">
    <span
      v-if="ranged"
      :style="{
        position: 'relative',
        width: '56px',
        height: '56px',
        borderRadius: '6px',
        background: colors.field,
        border: `1px solid ${colors.border}`,
        touchAction: 'none',
        cursor: 'crosshair',
      }"
      @pointerdown="drag"
      @pointermove="drag"
      @pointerup="emit('end')"
      @pointercancel="emit('end')"
    >
      <span
        :style="{
          position: 'absolute',
          left: percent(value[0]),
          top: percent(value[1]),
          width: '8px',
          height: '8px',
          margin: '-4px 0 0 -4px',
          borderRadius: '50%',
          background: colors.accent,
          pointerEvents: 'none',
        }"
      />
    </span>
    <span style="display: flex; flex-direction: column; gap: 4px">
      <input
        v-for="index in [0, 1] as const"
        :key="index"
        type="number"
        :step="param.step ?? 'any'"
        :value="value[index]"
        :style="{ ...field, width: '64px' }"
        @change="type(index, $event)"
      />
    </span>
  </span>
</template>
