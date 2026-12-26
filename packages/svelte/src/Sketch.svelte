<script lang="ts" generics="T extends ContextType = '2d', P extends ParamSchema = NoParams">
  import { untrack } from "svelte"

  import SketchPanel from "./SketchPanel.svelte"
  import { useSketch } from "./use-sketch.svelte.js"

  import type { SketchControls, SketchInput } from "./use-sketch.svelte.js"
  import type { ContextType, NoParams, ParamSchema, SketchManager, SketchSettingsFor } from "@canvascraft/core"
  import type { Snippet } from "svelte"

  interface Props {
    /** A sketch function, or a whole definition from `defineSketch`. */
    sketch: SketchInput<T, P>
    /** Settings, merged over a definition's own. */
    settings?: SketchSettingsFor<T>
    /** Called with the manager each time a sketch has loaded. */
    onready?: (manager: SketchManager<T, P>) => void
    /** Called when loading, settings or an export goes wrong. */
    onerror?: (error: unknown) => void
    /** Show a `<SketchPanel>` over the sketch, next to any `children`. Default: `false`. */
    panel?: boolean
    /** Content over the sketch. It gets the same controls as `useSketch`. */
    children?: Snippet<[SketchControls<P>]>
  }

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- svelte-check needs it for the generic T
  const { sketch, settings = {} as SketchSettingsFor<T>, panel = false, onready, onerror, children }: Props = $props()

  let canvas = $state<HTMLCanvasElement>()
  const contextKey = $derived(
    settings.context ?? (typeof sketch === "function" ? undefined : sketch.settings.context) ?? "2d",
  )

  /** The same controls as `useSketch`, for `bind:this`. */
  export const controls = useSketch<T, P>(
    () => canvas,
    () => sketch,
    () => settings,
  )

  $effect(() => {
    const manager = controls.manager
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- svelte-check needs it for the generic T
    if (manager) untrack(() => onready?.(manager as SketchManager<T, P>))
  })

  $effect(() => {
    const error = controls.error
    if (error !== undefined) untrack(() => onerror?.(error))
  })
</script>

<div
  class="canvascraft"
  style="position: relative; width: 100%; height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden"
>
  {#key contextKey}
    <canvas bind:this={canvas} style="display: block"></canvas>
  {/key}
  {#if panel}
    <SketchPanel {controls} onerror={(error) => onerror?.(error)} />
  {/if}
  {@render children?.(controls)}
</div>
