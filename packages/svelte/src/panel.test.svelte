<script lang="ts">
  import Sketch from "./Sketch.svelte"
  import SketchPanel from "./SketchPanel.svelte"

  import type { SketchControls, SketchInput } from "./use-sketch.svelte.js"
  import type { ContextType, ParamSchema } from "@canvascraft/core"

  interface Props {
    sketch: SketchInput<ContextType, ParamSchema>
    title: string
    onerror?: (error: unknown) => void
  }

  const { sketch, title, onerror }: Props = $props()

  let view = $state<{ controls: SketchControls<ParamSchema> }>()

  /** The controls of the sketch inside. */
  export const controls = () => view!.controls
</script>

<div style="width: 400px; height: 300px">
  <Sketch bind:this={view} {sketch}>
    {#snippet children(controls)}
      <SketchPanel {controls} {title} collapsed={false} {onerror} />
    {/snippet}
  </Sketch>
</div>
