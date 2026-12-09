<script setup lang="ts">
import type { SelectParam } from "@canvascraft/core"
import { field } from "../theme"

const { param, value } = defineProps<{ param: SelectParam; value: string | number }>()

const emit = defineEmits<{ update: [value: string | number] }>()

const choose = (event: Event) => {
  const select = event.target as HTMLSelectElement
  const option = param.options[select.selectedIndex]
  if (option !== undefined) emit("update", option)
  select.selectedIndex = param.options.indexOf(value)
}
</script>

<template>
  <select :style="field" @change="choose">
    <option v-for="option in param.options" :key="option" :selected="option === value">{{ option }}</option>
  </select>
</template>
