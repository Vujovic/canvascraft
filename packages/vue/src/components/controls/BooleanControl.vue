<script setup lang="ts">
import { colors } from "../theme"

import type { BooleanParam } from "@canvascraft/core"

const { value } = defineProps<{ param: BooleanParam; value: boolean }>()

const emit = defineEmits<{ update: [value: boolean] }>()

const toggle = (event: Event) => {
  const box = event.target as HTMLInputElement
  emit("update", box.checked)
  box.checked = value
}
</script>

<template>
  <span
    :style="{
      position: 'relative',
      display: 'inline-block',
      flex: 'none',
      width: '36px',
      height: '20px',
      borderRadius: '10px',
      background: value ? colors.accent : colors.field,
      border: `1px solid ${value ? 'transparent' : colors.border}`,
      boxSizing: 'border-box',
      transition: 'background 0.15s',
    }"
  >
    <span
      :style="{
        position: 'absolute',
        top: '2px',
        left: value ? '18px' : '2px',
        width: '14px',
        height: '14px',
        borderRadius: '50%',
        background: value ? '#fff' : colors.muted,
        transition: 'left 0.15s',
        pointerEvents: 'none',
      }"
    />
    <input
      type="checkbox"
      role="switch"
      :checked="value"
      style="position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer"
      @change="toggle"
    />
  </span>
</template>
