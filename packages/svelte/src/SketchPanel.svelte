<script lang="ts" generics="P extends ParamSchema = NoParams">
  import { untrack } from "svelte"
  import { createPanel } from "@canvascraft/panel"

  import type { SketchControls } from "./use-sketch.svelte.js"
  import type { NoParams, ParamSchema } from "@canvascraft/core"
  import type { PanelTheme } from "@canvascraft/panel"

  interface Props {
    /** What `<Sketch>`'s `children` snippet or `useSketch` gives you. */
    controls: SketchControls<P>
    /** The heading. Default: `"Controls"`. */
    title?: string
    /** `"auto"` follows the page's colour scheme. Colours can be changed with `--cc-panel-*` custom properties. */
    theme?: PanelTheme
    /** Start collapsed to a small + button. Default: `true`. */
    collapsed?: boolean
    /** Called when an export or recording started from the panel fails. */
    onerror?: (error: unknown) => void
  }

  const { controls, title = "Controls", theme = "auto", collapsed = true, onerror }: Props = $props()

  let anchor = $state<HTMLElement>()
  let wasCollapsed = untrack(() => collapsed)

  const onError = (error: unknown) => {
    console.error(error)
    onerror?.(error)
  }

  $effect(() => {
    const manager = controls.manager
    const parent = anchor?.parentElement
    if (!manager || !parent) return
    const panel = createPanel(manager, { parent, title, theme, collapsed: wasCollapsed, onError })
    return () => {
      wasCollapsed = panel.collapsed
      panel.destroy()
    }
  })
</script>

<span bind:this={anchor} hidden></span>
