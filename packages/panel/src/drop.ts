/**
 * Lets you drop a `.json` file on `target`. Only file drags are handled, so dragging text into a field still works, and
 * other kinds of files are ignored. `onHover` gets `true` when a file is dragged over the target and `false` when it
 * leaves or is dropped.
 *
 * @example
 * const drop = createDrop(parent, (file) => console.log(file.name), (hovering) => console.log(hovering))
 * drop.destroy()
 */
export function createDrop(
  target: HTMLElement,
  onFile: (file: File) => void,
  onHover: (hovering: boolean) => void,
): { destroy: () => void } {
  let hovering = false
  const hover = (value: boolean) => {
    if (value === hovering) return
    hovering = value
    onHover(value)
  }

  const over = (event: DragEvent) => {
    if (!event.dataTransfer?.types.includes("Files")) return
    event.preventDefault()
    event.dataTransfer.dropEffect = "copy"
    hover(true)
  }

  const leave = (event: DragEvent) => {
    if (!(event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) hover(false)
  }

  const drop = (event: DragEvent) => {
    hover(false)
    if (!event.dataTransfer?.types.includes("Files")) return
    event.preventDefault()
    const file = [...event.dataTransfer.files].find(({ name }) => name.toLowerCase().endsWith(".json"))
    if (file) onFile(file)
  }

  target.addEventListener("dragover", over)
  target.addEventListener("dragleave", leave)
  target.addEventListener("drop", drop)

  return {
    destroy: () => {
      hover(false)
      target.removeEventListener("dragover", over)
      target.removeEventListener("dragleave", leave)
      target.removeEventListener("drop", drop)
    },
  }
}
