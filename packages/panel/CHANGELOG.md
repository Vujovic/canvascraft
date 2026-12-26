# @canvascraft/panel

## 0.4.0

### Minor Changes

- Record as MP4 from the panel: it's in the format list next to Record, and what you get unless the sketch says otherwise.
  When an export fails or comes out different from what you asked for, a line at the bottom of the panel now says why,
  even
  while the panel is folded down.

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.15.0

## 0.3.0

### Minor Changes

- Drop a .json file saved next to an export onto the sketch to load its params, as one undo step. The canvas gets an
  outline while a file is dragged over it. Works for sketches with params, also while the panel is collapsed.

  Record has its own pickers: a ZIP of PNGs, JPEGs, WebPs or SVGs, or a GIF, and a scale. The pickers next to Export now
  only change Export. While recording, the pickers make room for the cancel button.

  The Settings section starts folded. Click its heading to open it.

## 0.2.0

### Minor Changes

- The playback row gets new controls and a cleaner look:

  - Sketches with audio show the time as minutes and seconds and get a speaker button. It opens a vertical volume slider
    with a mute button, and turns the sound on while the browser keeps it off.
  - A repeat toggle turns `settings.loop` off and on, for sketches with a `duration`.
  - Play and pause are icon buttons.
  - Dragging the timeline no longer leaves a playing sketch paused: it plays on from where you let go.

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.14.0

## 0.1.3

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.13.0

## 0.1.2

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.12.0

## 0.1.1

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.11.0

## 0.1.0

### Minor Changes

- First release. `createPanel(manager)` adds the params panel to any sketch, in plain DOM with no framework needed: a
  control for each param, playback, undo, save, load, reset, open, export and record, a theme picker, and a keyboard
  button that lists the hotkeys. Options: `title`, `theme`, `collapsed`, `parent` and `onError`.

### Patch Changes

- Updated dependencies [55f181e]
- Updated dependencies
  - @canvascraft/core@0.10.0
