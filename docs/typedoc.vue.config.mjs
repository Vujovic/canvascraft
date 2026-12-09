// @ts-check
import core from "./typedoc.config.mjs"

const coreTypes = [
  "ContextType",
  "ExportFrameOptions",
  "HotkeyAction",
  "ImageEncoding",
  "NoParams",
  "ParamHistory",
  "ParamSchema",
  "ParamValues",
  "RecordFormat",
  "RecordOptions",
  "SketchDefinition",
  "SketchFn",
  "SketchManager",
  "SketchProps",
  "SketchSettingsFor",
]

/** @type {Partial<import("typedoc").TypeDocOptions & import("typedoc-plugin-markdown").PluginOptions>} */
export default {
  ...core,
  entryPoints: ["../packages/vue/src/composables/use-sketch.ts"],
  tsconfig: "./tsconfig.vue-api.json",
  out: "api/vue",
  pageTitleTemplates: { ...core.pageTitleTemplates, index: "Vue API reference" },
  externalSymbolLinkMappings: {
    "@canvascraft/core": Object.fromEntries(coreTypes.map((name) => [name, `/api/${name}`])),
  },
}
