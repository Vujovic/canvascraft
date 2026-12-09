<script setup lang="ts">
import { colors, field } from "./theme"
import PanelIcon from "./icons/IconPanel.vue"

defineOptions({ inheritAttrs: false })

const { options, selected } = defineProps<{ options: readonly string[]; selected: number }>()

const emit = defineEmits<{ choose: [index: number] }>()

const choose = (event: Event) => {
  const select = event.target as HTMLSelectElement
  emit("choose", select.selectedIndex)
  select.selectedIndex = selected
}
</script>

<template>
  <span style="position: relative; display: inline-flex; align-items: center">
    <select
      v-bind="$attrs"
      :style="{ ...field, appearance: 'none', paddingRight: '24px', cursor: 'pointer', width: '100%' }"
      @change="choose"
    >
      <option v-for="(option, index) in options" :key="option" :selected="index === selected">{{ option }}</option>
    </select>
    <span :style="{ position: 'absolute', right: '6px', display: 'flex', color: colors.muted, pointerEvents: 'none' }">
      <PanelIcon name="chevron" :size="14" />
    </span>
  </span>
</template>
