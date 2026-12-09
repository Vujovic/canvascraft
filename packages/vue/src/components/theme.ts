import type { CSSProperties } from "vue"

const token = (name: string, light: string, dark: string) => `var(--cc-panel-${name}, light-dark(${light}, ${dark}))`

/**
 * The panel's colours. Each one is a CSS custom property you can set on the panel or any parent, with a light and a
 * dark default that follow the page's colour scheme.
 *
 * @example
 * .my-page { --cc-panel-accent: hotpink; }
 */
export const colors = {
  background: token("bg", "rgb(255 255 255 / 0.97)", "rgb(24 24 27 / 0.95)"),
  text: token("fg", "#18181b", "#f4f4f5"),
  muted: token("muted", "#71717a", "#a1a1aa"),
  border: token("border", "rgb(0 0 0 / 0.12)", "rgb(255 255 255 / 0.14)"),
  field: token("field", "rgb(0 0 0 / 0.05)", "rgb(255 255 255 / 0.08)"),
  accent: `var(--cc-panel-accent-pick, ${token("accent", "#167a58", "#11edf8")})`,
  defaultAccent: token("accent", "#167a58", "#11edf8"),
}

/** Inputs and selects. */
export const field: CSSProperties = {
  font: "inherit",
  color: "inherit",
  background: colors.field,
  border: `1px solid ${colors.border}`,
  borderRadius: "6px",
  padding: "3px 8px",
}

/** Buttons; `disabled` fades them out. Icons sit before the label. */
export const button = (disabled = false): CSSProperties => ({
  ...field,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "5px",
  padding: "3px 8px",
  cursor: disabled ? "default" : "pointer",
  opacity: disabled ? 0.4 : 1,
})

/** A bordered box with a small label on top, for grouping related settings. */
export const group: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  padding: "6px 8px 8px",
  border: `1px solid ${colors.border}`,
  borderRadius: "8px",
}

/** The small label of a `group`. */
export const groupLabel: CSSProperties = {
  fontSize: "11px",
  color: colors.muted,
}
