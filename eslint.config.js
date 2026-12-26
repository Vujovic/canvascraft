import js from "@eslint/js"
import { vueTsConfigs, withVueTs } from "@vue/eslint-config-typescript"
import prettier from "eslint-config-prettier/flat"
import pluginSvelte from "eslint-plugin-svelte"
import pluginVue from "eslint-plugin-vue"
import globals from "globals"
import tseslint from "typescript-eslint"

export default withVueTs(
  { rootDir: import.meta.dirname },

  { ignores: ["**/dist", "**/node_modules", "**/.vitepress/cache"] },

  js.configs.recommended,
  pluginVue.configs["flat/recommended"],
  vueTsConfigs.recommendedTypeChecked,
  pluginSvelte.configs.recommended,

  { languageOptions: { globals: globals.browser } },

  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: { parser: tseslint.parser, projectService: true, extraFileExtensions: [".svelte"] },
    },
  },

  {
    files: ["**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  { rules: { "vue/multi-word-component-names": ["error", { ignores: ["Sketch"] }] } },

  prettier,
  pluginSvelte.configs.prettier,
)
