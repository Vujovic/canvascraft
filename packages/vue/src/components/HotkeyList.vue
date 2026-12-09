<script setup lang="ts">
import { computed } from "vue"

import { formatHotkey } from "./format-hotkey"
import { colors } from "./theme"

import type { HotkeyAction } from "@canvascraft/core"

const { hotkeys } = defineProps<{ hotkeys: Readonly<Record<HotkeyAction, string | false>> }>()

const labels: Record<HotkeyAction, string> = {
  undo: "Undo",
  redo: "Redo",
  saveState: "Save",
  revert: "Load saved",
  togglePlay: "Play / pause",
  exportFrame: "Export frame",
  record: "Record",
  cancelRecording: "Cancel recording",
}

const rows = computed(() =>
  (Object.keys(labels) as HotkeyAction[]).flatMap((action) => {
    const combo = hotkeys[action]
    return combo === false ? [] : [{ action, label: labels[action], keys: formatHotkey(combo) }]
  }),
)
</script>

<template>
  <details v-if="rows.length > 0" class="canvascraft-hotkeys">
    <summary :style="{ margin: 0, cursor: 'pointer', color: colors.muted }">Keys</summary>
    <div
      v-for="row in rows"
      :key="row.action"
      style="display: flex; justify-content: space-between; gap: 12px; font-variant-numeric: tabular-nums"
    >
      <span>{{ row.label }}</span>
      <kbd :style="{ font: 'inherit', color: colors.muted }">{{ row.keys }}</kbd>
    </div>
  </details>
</template>
