<script setup lang="ts" generic="P extends ParamSchema = NoParams">
import { onBeforeUnmount, useTemplateRef, watch } from "vue"
import { createPanel } from "@canvascraft/panel"

import type { SketchControls } from "./use-sketch"
import type { NoParams, ParamSchema } from "@canvascraft/core"
import type { Panel, PanelTheme } from "@canvascraft/panel"

const {
  controls,
  title = "Controls",
  theme = "auto",
  collapsed = true,
} = defineProps<{
  /** What `<Sketch>`'s slot gives you. */
  controls: SketchControls<P>
  /** The heading. Default: `"Controls"`. */
  title?: string
  /** `"auto"` follows the page's colour scheme. Colours can be changed with `--cc-panel-*` custom properties. */
  theme?: PanelTheme
  /** Start collapsed to a small + button. Default: `true`. */
  collapsed?: boolean
}>()

const emit = defineEmits<{ error: [error: unknown] }>()

const anchor = useTemplateRef<HTMLElement>("anchor")
let panel: Panel | undefined
let wasCollapsed = collapsed

const onError = (error: unknown) => {
  console.error(error)
  emit("error", error)
}

watch(
  [() => controls.manager.value, anchor, () => title, () => theme],
  ([manager, element]) => {
    if (panel) wasCollapsed = panel.collapsed
    panel?.destroy()
    panel = undefined
    const parent = element?.parentElement
    if (manager && parent) panel = createPanel(manager, { parent, title, theme, collapsed: wasCollapsed, onError })
  },
  { immediate: true, flush: "post" },
)

onBeforeUnmount(() => panel?.destroy())
</script>

<template>
  <span ref="anchor" hidden />
</template>
