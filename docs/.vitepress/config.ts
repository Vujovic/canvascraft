import { defineConfig } from "vitepress"

import typedocSidebar from "../api/typedoc-sidebar.json" with { type: "json" }
import vueSidebar from "../api/vue/typedoc-sidebar.json" with { type: "json" }

export default defineConfig({
  title: "canvascraft",
  description: "Creative coding in TypeScript. Sketch, animate, tweak and export.",
  head: [["link", { rel: "icon", type: "image/svg+xml", href: "/logo.svg" }]],
  themeConfig: {
    logo: { light: "/logo-light.svg", dark: "/logo.svg" },
    search: { provider: "local" },
    nav: [
      { text: "Guide", link: "/guide/getting-started" },
      { text: "Examples", link: "/examples/" },
      { text: "API", link: "/api/" },
    ],
    sidebar: {
      "/guide/": [
        {
          text: "Guide",
          items: [
            { text: "Why canvascraft", link: "/guide/why" },
            { text: "Getting started", link: "/guide/getting-started" },
            { text: "Sketches", link: "/guide/sketches" },
            { text: "Animation", link: "/guide/animation" },
            { text: "Audio", link: "/guide/audio" },
            { text: "Randomness and noise", link: "/guide/randomness" },
            { text: "Params", link: "/guide/params" },
            { text: "Params panel", link: "/guide/panel" },
            { text: "Export and recording", link: "/guide/export" },
            { text: "Colour", link: "/guide/colour" },
          ],
        },
        {
          text: "Maths",
          items: [
            { text: "Helpers", link: "/guide/helpers" },
            { text: "Numbers and easing", link: "/guide/numbers" },
            { text: "Vectors and curves", link: "/guide/vectors" },
            { text: "Shapes and paths", link: "/guide/shapes" },
            { text: "Triangles and cells", link: "/guide/meshes" },
            { text: "Finding neighbours", link: "/guide/neighbours" },
          ],
        },
        {
          text: "Frameworks",
          items: [
            { text: "Vue", link: "/guide/vue" },
            { text: "Svelte", link: "/guide/svelte" },
          ],
        },
        {
          text: "Advanced",
          items: [
            { text: "Print and units", link: "/guide/print" },
            { text: "WebGL", link: "/guide/webgl" },
            { text: "three.js", link: "/guide/three" },
          ],
        },
      ],
      "/api/": [
        { text: "Core", link: "/api/", items: typedocSidebar },
        { text: "Vue", link: "/api/vue", items: vueSidebar },
      ],
    },
    socialLinks: [{ icon: "github", link: "https://github.com/Vujovic/canvascraft" }],
  },
})
