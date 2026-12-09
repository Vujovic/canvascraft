<script setup lang="ts">
import type { TextParam } from "@canvascraft/core"
import { field } from "../theme"

const { value } = defineProps<{ param: TextParam; value: string }>()

const emit = defineEmits<{ update: [value: string] }>()

const type = (event: Event) => {
  const field = event.target as HTMLInputElement | HTMLTextAreaElement
  emit("update", field.value)
  field.value = value
}
</script>

<template>
  <textarea
    v-if="param.multiline"
    :value="value"
    rows="3"
    :style="{ ...field, width: '160px', resize: 'vertical' }"
    @change="type"
  />
  <input v-else type="text" :value="value" :style="{ ...field, width: '160px' }" @change="type" />
</template>
