<script setup lang="ts" generic="P extends ParamSchema = NoParams">
import { computed, ref, useTemplateRef, watch } from "vue"

import ExportRow from "./ExportRow.vue"
import HotkeyList from "./HotkeyList.vue"
import PlaybackRow from "./PlaybackRow.vue"
import ThemeRow from "./ThemeRow.vue"

import BooleanControl from "./controls/BooleanControl.vue"
import ColorControl from "./controls/ColorControl.vue"
import NumberControl from "./controls/NumberControl.vue"
import SeedControl from "./controls/SeedControl.vue"
import SelectControl from "./controls/SelectControl.vue"
import TextControl from "./controls/TextControl.vue"
import Vec2Control from "./controls/Vec2Control.vue"

import { button, colors } from "./theme"
import PanelIcon from "./icons/IconPanel.vue"

import type { SketchControls } from "../composables/use-sketch"
import type { NoParams, ParamSchema, SelectParam } from "@canvascraft/core"
import type { CSSProperties } from "vue"

const {
  controls,
  title = "Controls",
  theme = "auto",
  collapsed: startCollapsed = true,
} = defineProps<{
  /** What `<Sketch>`'s slot gives you. */
  controls: SketchControls<P>
  /** The heading. Default: `"Controls"`. */
  title?: string
  /** `"auto"` follows the page's colour scheme. Colours can be changed with `--cc-panel-*` custom properties. */
  theme?: "auto" | "light" | "dark"
  /** Start collapsed to a small + button. Default: `true`. */
  collapsed?: boolean
}>()

const collapsed = ref(startCollapsed)

type Look = { theme: "auto" | "light" | "dark"; accent: string | undefined }

const lookKey = "canvascraft:panel-look"

const readLook = (): Partial<Look> => {
  try {
    return JSON.parse(localStorage.getItem(lookKey) ?? "{}") as Partial<Look>
  } catch {
    return {}
  }
}

const stored = readLook()
const look = ref<Look>({ theme: stored.theme ?? theme, accent: stored.accent })

watch(
  look,
  (value) => {
    try {
      localStorage.setItem(lookKey, JSON.stringify(value))
    } catch {
      return
    }
  },
  { deep: true },
)

const rows = computed(() =>
  Object.entries(controls.schema).map(([key, p]) => ({
    key,
    param: p,
    label: p.label ?? key,
    value: (controls.params as Record<string, unknown>)[key],
  })),
)

const set = (key: string, value: unknown) => {
  try {
    controls.setParams({ [key]: value } as Partial<typeof controls.params>)
  } catch (error) {
    console.warn(error)
  }
}

const fileInput = useTemplateRef<HTMLInputElement>("file")

const open = async () => {
  const file = fileInput.value?.files?.[0]
  if (!fileInput.value || !file) return
  fileInput.value.value = ""
  try {
    controls.loadParams(await file.text())
  } catch (error) {
    console.warn(error)
  }
}

const tool: CSSProperties = { flex: "1 1 0", minWidth: 0, padding: "3px 4px", gap: "4px", fontSize: "12px" }
const iconTool: CSSProperties = { flex: "none", padding: "3px 7px" }

const box = computed<CSSProperties>(() => ({
  position: "absolute",
  top: "12px",
  right: "12px",
  width: collapsed.value ? "auto" : "320px",
  maxWidth: "calc(100% - 24px)",
  maxHeight: "calc(100% - 24px)",
  display: "flex",
  flexDirection: "column",
  boxSizing: "border-box",
  borderRadius: "12px",
  colorScheme: look.value.theme === "auto" ? undefined : look.value.theme,
  ...(look.value.accent === undefined ? {} : { "--cc-panel-accent-pick": look.value.accent }),
  background: colors.background,
  color: colors.text,
  accentColor: colors.accent,
  border: `1px solid ${colors.border}`,
  boxShadow: "0 8px 24px rgb(0 0 0 / 0.18)",
  backdropFilter: "blur(8px)",
  font: "var(--cc-panel-font, 13px/1.5 system-ui, sans-serif)",
}))
</script>

<template>
  <div class="canvascraft-panel" :style="box">
    <button
      type="button"
      :aria-expanded="!collapsed"
      :aria-label="collapsed ? `Open ${title}` : undefined"
      :title="collapsed ? title : undefined"
      :style="{
        display: 'flex',
        width: '100%',
        gap: '8px',
        alignItems: 'center',
        padding: collapsed ? '6px 12px' : '10px 12px',
        border: 'none',
        borderBottom: collapsed ? 'none' : `1px solid ${colors.border}`,
        background: 'none',
        font: 'inherit',
        fontSize: '15px',
        fontWeight: 600,
        color: 'inherit',
        cursor: 'pointer',
      }"
      @click="collapsed = !collapsed"
    >
      <template v-if="!collapsed">
        <PanelIcon name="sliders" />
        <span style="flex: 1; text-align: left">{{ title }}</span>
      </template>
      <span :style="{ color: colors.muted }">{{ collapsed ? "+" : "−" }}</span>
    </button>
    <div v-show="!collapsed" style="min-height: 0; overflow-y: auto">
      <div
        v-for="(row, index) in rows"
        :key="row.key"
        :style="{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          padding: '6px 12px',
          borderTop: index === 0 ? 'none' : `1px solid ${colors.border}`,
        }"
      >
        <span>{{ row.label }}</span>
        <NumberControl
          v-if="row.param.kind === 'number' || row.param.kind === 'int'"
          :param="row.param"
          :value="row.value as number"
          @update="set(row.key, $event)"
          @begin="controls.history.begin()"
          @end="controls.history.end()"
        />
        <BooleanControl
          v-else-if="row.param.kind === 'boolean'"
          :param="row.param"
          :value="row.value as boolean"
          @update="set(row.key, $event)"
        />
        <ColorControl
          v-else-if="row.param.kind === 'color'"
          :param="row.param"
          :value="row.value as string"
          @update="set(row.key, $event)"
          @begin="controls.history.begin()"
          @end="controls.history.end()"
        />
        <SelectControl
          v-else-if="row.param.kind === 'select'"
          :param="row.param"
          :value="row.value as SelectParam['value']"
          @update="set(row.key, $event)"
        />
        <SeedControl
          v-else-if="row.param.kind === 'seed'"
          :param="row.param"
          :value="row.value as number"
          @update="set(row.key, $event)"
        />
        <TextControl
          v-else-if="row.param.kind === 'text'"
          :param="row.param"
          :value="row.value as string"
          @update="set(row.key, $event)"
        />
        <Vec2Control
          v-else-if="row.param.kind === 'vec2'"
          :param="row.param"
          :value="row.value as [number, number]"
          @update="set(row.key, $event)"
          @begin="controls.history.begin()"
          @end="controls.history.end()"
        />
      </div>
      <PlaybackRow :controls="controls" />
      <details
        open
        class="canvascraft-settings"
        :style="{ padding: '8px 12px 10px', borderTop: `1px solid ${colors.border}` }"
      >
        <summary :style="{ margin: 0, cursor: 'pointer', color: colors.muted }">Settings</summary>
        <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px">
          <div v-if="rows.length > 0" style="display: flex; gap: 4px">
            <button
              type="button"
              aria-label="Undo"
              title="Undo"
              :disabled="!controls.history.canUndo"
              :style="{ ...button(!controls.history.canUndo), ...iconTool }"
              @click="controls.history.undo()"
            >
              <PanelIcon name="undo" :size="13" />
            </button>
            <button
              type="button"
              aria-label="Redo"
              title="Redo"
              :disabled="!controls.history.canRedo"
              :style="{ ...button(!controls.history.canRedo), ...iconTool }"
              @click="controls.history.redo()"
            >
              <PanelIcon name="redo" :size="13" />
            </button>
            <button type="button" :style="{ ...button(), ...tool }" @click="controls.history.save()">
              <PanelIcon name="save" :size="13" />
              Save
            </button>
            <button
              type="button"
              :disabled="!controls.history.saved"
              :style="{ ...button(!controls.history.saved), ...tool }"
              @click="controls.history.revert()"
            >
              <PanelIcon name="load" :size="13" />
              Load
            </button>
            <button type="button" :style="{ ...button(), ...tool }" @click="controls.resetParams()">
              <PanelIcon name="reset" :size="13" />
              Reset
            </button>
            <button type="button" :style="{ ...button(), ...tool }" @click="fileInput?.click()">
              <PanelIcon name="file" :size="13" />
              Open
            </button>
            <input ref="file" type="file" accept=".json,application/json" hidden @change="open" />
          </div>
          <ExportRow :controls="controls" />
          <ThemeRow
            :theme="look.theme"
            :accent="look.accent"
            @theme="look.theme = $event"
            @accent="look.accent = $event"
          />
          <HotkeyList :hotkeys="controls.state.hotkeys" />
        </div>
      </details>
    </div>
  </div>
</template>
