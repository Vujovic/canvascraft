<script setup lang="ts">
import { color, type ColorParam } from "@canvascraft/core"
import { computed } from "vue"
import { colors, field } from "../theme"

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
    <input
      type="color"
      :value="hex"
      :style="{
        width: '28px',
        height: '20px',
        padding: 0,
        border: `1px solid ${colors.border}`,
        borderRadius: '4px',
        background: 'none',
      }"
      @input="pick"
      @change="done"
    />
    <input type="text" :value="value" spellcheck="false" :style="{ ...field, width: '88px' }" @change="type" />
  </span>
</template>
