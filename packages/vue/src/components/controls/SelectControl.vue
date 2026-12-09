<script setup lang="ts">
import { computed } from "vue"

import PanelSelect from "../PanelSelect.vue"

import type { SelectParam } from "@canvascraft/core"

const { param, value } = defineProps<{ param: SelectParam; value: string | number }>()

const emit = defineEmits<{ update: [value: string | number] }>()

const labels = computed(() => param.options.map(String))

const choose = (index: number) => {
  const option = param.options[index]
  if (option !== undefined) emit("update", option)
}
</script>

<template>
  <PanelSelect :options="labels" :selected="param.options.indexOf(value)" @choose="choose" />
</template>
