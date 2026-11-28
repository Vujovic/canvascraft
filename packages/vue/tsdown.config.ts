import { defineConfig } from "tsdown"
import Vue from "unplugin-vue/rolldown"

export default defineConfig({
  entry: ["./src/index.ts"],
  platform: "neutral",
  plugins: [Vue({ isProduction: true })],
  dts: { tsc: { vue: true } },
  exports: { devExports: true },
})
