<script setup lang="ts">
import { color } from "@canvascraft/core"
import { computed } from "vue"

import { colors, field } from "../theme"
import PanelIcon from "../icons/IconPanel.vue"

import type { ColorParam } from "@canvascraft/core"

const { value } = defineProps<{ param: ColorParam; value: string }>()

const emit = defineEmits<{
  update: [value: string]
  begin: []
  end: []
}>()

const hex = computed(() => color.toHex(value).slice(0, 7))

let picking = false

const pick = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (!picking) emit("begin")
  picking = true
  emit("update", input.value)
  input.value = hex.value
}

const done = () => {
  picking = false
  emit("end")
}

const type = (event: Event) => {
  const input = event.target as HTMLInputElement
  emit("update", input.value.trim())
  input.value = value
}
</script>

<template>
  <span style="display: flex; gap: 6px; align-items: center">
    <span
      :style="{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        width: '40px',
        height: '26px',
        boxSizing: 'border-box',
        padding: '0 4px',
        borderRadius: '6px',
        border: `1px solid ${colors.border}`,
        background: hex,
        color: '#fff',
      }"
    >
      <PanelIcon name="pipette" :size="12" style="filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.7))" />
      <input
        type="color"
        aria-label="Pick a colour"
        :value="hex"
        style="
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          margin: 0;
          padding: 0;
          opacity: 0;
          cursor: pointer;
        "
        @input="pick"
        @change="done"
      />
    </span>
    <input type="text" :value="value" spellcheck="false" :style="{ ...field, width: '96px' }" @change="type" />
  </span>
</template>
