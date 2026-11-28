<script setup lang="ts" generic="T extends ContextType = '2d'">
import type { ContextType, SketchFn, SketchManager, SketchSettings } from "@canvascraft/core"
import { computed, useTemplateRef, watch } from "vue"
import { useSketch, type SketchControls } from "./use-sketch"

const props = withDefaults(
  defineProps<{
    sketch: SketchFn<T>
    settings?: SketchSettings<T>
    reactive?: boolean
  }>(),
  {
    settings: () => ({}),
    reactive: true,
  },
)

const emit = defineEmits<{
  ready: [manager: SketchManager<T>]
}>()

defineSlots<{
  default?: (controls: SketchControls) => unknown
}>()

const canvas = useTemplateRef<HTMLCanvasElement>("canvas")
const contextKey = computed(() => props.settings.context ?? "2d")

const { manager, error, ...controls } = useSketch(
  canvas,
  computed(() => props.sketch),
  () => props.settings,
  { reactive: props.reactive },
)

watch(manager, (current) => {
  if (current) emit("ready", current)
})

defineExpose({ manager, error, ...controls })
</script>

<template>
  <div
    class="canvascraft"
    style="
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    "
  >
    <canvas :key="contextKey" ref="canvas" style="display: block" />
    <slot v-bind="controls" />
  </div>
</template>
