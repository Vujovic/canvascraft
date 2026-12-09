---
"@canvascraft/core": minor
---

Save frames as SVG: encoding: "image/svg+xml" records the normal canvas calls (paths, transforms, styles, gradients, text) into an SVG at the sketch's real size, ready for pen plotters. Recording saves a zip of SVGs. Calls SVG can't hold make the export reject with an SvgExportError listing them, and hotkey export errors go to the new manager.onError.
