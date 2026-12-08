import type { Theme } from "vitepress"
import DefaultTheme from "vitepress/theme"
import { h } from "vue"

import { Sketch } from "@canvascraft/vue"
import ExampleCard from "../../components/ExampleCard.vue"
import HeroSketch from "../../components/HeroSketch.vue"

import "./style.css"

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, { "home-hero-image": () => h(HeroSketch) }),
  enhanceApp({ app }) {
    app.component("Sketch", Sketch)
    app.component("ExampleCard", ExampleCard)
  },
} satisfies Theme
