<script setup lang="ts" generic="T extends ContextType = '2d', P extends ParamSchema = NoParams">
import type { ContextType, NoParams, ParamSchema, SketchManager, SketchSettingsFor } from "@canvascraft/core"
import { computed, useTemplateRef, watch } from "vue"
import { useSketch, type SketchControls, type SketchInput } from "./use-sketch"

const props = withDefaults(
  defineProps<{
    sketch: SketchInput<T, P>
    settings?: SketchSettingsFor<T>
    reactive?: boolean
  }>(),
  {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- vue-tsc needs it for the generic T
    settings: () => ({}) as SketchSettingsFor<T>,
    reactive: true,
  },
)

const emit = defineEmits<{
  ready: [manager: SketchManager<T, P>]
  error: [error: unknown]
}>()

defineSlots<{
  default?: (controls: SketchControls<P>) => unknown
}>()

const canvas = useTemplateRef<HTMLCanvasElement>("canvas")
const contextKey = computed(
  () =>
    props.settings.context ?? (typeof props.sketch === "function" ? undefined : props.sketch.settings.context) ?? "2d",
)

const { manager, error, ...controls } = useSketch<T, P>(
  canvas,
  computed(() => props.sketch),
  () => props.settings,
  { reactive: props.reactive },
)

watch(manager, (current) => {
  if (current) emit("ready", current)
})

watch(error, (current) => {
  if (current !== undefined) emit("error", current)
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
