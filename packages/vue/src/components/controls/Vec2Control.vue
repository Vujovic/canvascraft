<script setup lang="ts">
import { computed } from "vue"

import { colors, field } from "../theme"

import type { Vec2Param } from "@canvascraft/core"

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
        flex: 'none',
        width: '64px',
        height: '64px',
        boxSizing: 'border-box',
        borderRadius: '8px',
        background: colors.field,
        border: `1px solid ${colors.border}`,
        touchAction: 'none',
        cursor: 'crosshair',
        overflow: 'hidden',
      }"
      @pointerdown="drag"
      @pointermove="drag"
      @pointerup="emit('end')"
      @pointercancel="emit('end')"
    >
      <span
        :style="{ position: 'absolute', left: '50%', top: 0, bottom: 0, borderLeft: `1px solid ${colors.border}` }"
      />
      <span :style="{ position: 'absolute', top: '50%', left: 0, right: 0, borderTop: `1px solid ${colors.border}` }" />
      <span
        :style="{
          position: 'absolute',
          left: percent(value[0]),
          top: percent(value[1]),
          width: '10px',
          height: '10px',
          margin: '-5px 0 0 -5px',
          borderRadius: '50%',
          background: colors.accent,
          pointerEvents: 'none',
        }"
      />
    </span>
    <span style="display: flex; flex-direction: column; gap: 4px">
      <label
        v-for="index in [0, 1] as const"
        :key="index"
        :style="{ ...field, display: 'flex', alignItems: 'center', gap: '4px', width: '80px', boxSizing: 'border-box' }"
      >
        <span :style="{ color: colors.muted }">{{ index === 0 ? "X:" : "Y:" }}</span>
        <input
          type="number"
          :step="param.step ?? 'any'"
          :value="value[index]"
          style="flex: 1; min-width: 0; padding: 0; border: none; background: none; font: inherit; color: inherit"
          @change="type(index, $event)"
        />
      </label>
    </span>
  </span>
</template>
