<script setup lang="ts" generic="T extends ContextType = '2d', P extends ParamSchema = NoParams">
import type { ContextType, NoParams, ParamSchema } from "@canvascraft/core"
import { Sketch, type SketchInput } from "@canvascraft/vue"

defineProps<{
  sketch: SketchInput<T, P>
  title: string
  tag: string
  href: string
}>()
</script>

<template>
  <a class="example-card" :href="href">
    <div class="example-card__sketch">
      <ClientOnly>
        <Sketch :sketch="sketch" />
      </ClientOnly>
      <code class="example-card__tag">{{ tag }}</code>
    </div>
    <span class="example-card__title">{{ title }}</span>
  </a>
</template>

<style scoped>
.example-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  text-decoration: none;
  color: inherit;
  transition: border-color 0.2s;
}

.example-card:hover {
  border-color: var(--vp-c-brand-1);
}

.example-card__sketch {
  position: relative;
  aspect-ratio: 1;
}

.example-card__tag {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 12px;
  white-space: nowrap;
  background: var(--vp-c-bg-soft);
}

.example-card__title {
  overflow: hidden;
  padding: 10px 14px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
