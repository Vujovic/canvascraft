<script setup lang="ts">
import PanelSelect from "./PanelSelect.vue"

import { colors, group, groupLabel } from "./theme"

const { theme, accent } = defineProps<{ theme: "auto" | "light" | "dark"; accent: string | undefined }>()

const emit = defineEmits<{ theme: [theme: "auto" | "light" | "dark"]; accent: [accent: string | undefined] }>()

const themes = ["auto", "light", "dark"] as const
const accents = ["#e11d48", "#f59e0b", "#8b5cf6", "#3b82f6"]

const swatch = (fill: string, active: boolean) => ({
  width: "18px",
  height: "18px",
  padding: 0,
  borderRadius: "50%",
  background: fill,
  border: `2px solid ${active ? colors.text : "transparent"}`,
  outline: `1px solid ${colors.border}`,
  cursor: "pointer",
})
</script>

<template>
  <div :style="group">
    <span :style="groupLabel">Theme</span>
    <div style="display: flex; gap: 8px; align-items: center">
      <PanelSelect
        aria-label="Theme"
        :options="['Auto', 'Light', 'Dark']"
        :selected="themes.indexOf(theme)"
        @choose="(index) => emit('theme', themes[index] ?? 'auto')"
      />
      <span style="display: flex; gap: 6px; margin-left: auto">
        <button
          type="button"
          aria-label="Default accent"
          :style="swatch(colors.defaultAccent, accent === undefined)"
          @click="emit('accent', undefined)"
        />
        <button
          v-for="fill in accents"
          :key="fill"
          type="button"
          :aria-label="`Accent ${fill}`"
          :style="swatch(fill, accent === fill)"
          @click="emit('accent', fill)"
        />
      </span>
    </div>
  </div>
</template>
