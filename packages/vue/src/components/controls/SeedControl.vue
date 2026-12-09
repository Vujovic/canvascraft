<script setup lang="ts">
import { randomSeed } from "@canvascraft/core"

import { button, field } from "../theme"
import PanelIcon from "../icons/IconPanel.vue"

import type { SeedParam } from "@canvascraft/core"

const { value } = defineProps<{ param: SeedParam; value: number }>()

const emit = defineEmits<{ update: [value: number] }>()

const type = (event: Event) => {
  const input = event.target as HTMLInputElement
  const next = Number(input.value)
  if (Number.isFinite(next)) emit("update", next)
  input.value = String(value)
}
</script>

<template>
  <span style="display: flex; gap: 6px; align-items: center">
    <input type="number" step="1" :value="value" :style="{ ...field, width: '72px' }" @change="type" />
    <button type="button" :style="button()" @click="emit('update', Number(randomSeed()))">
      <PanelIcon name="shuffle" :size="14" />
      Random
    </button>
  </span>
</template>
