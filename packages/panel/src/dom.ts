/** Inline styles for {@link el}. */
export type Style = Partial<Record<keyof CSSStyleDeclaration, string>>

/**
 * Creates an element with inline styles and children.
 *
 * @example
 * el("span", { color: "red" }, "Hello")
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: Style = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  Object.assign(element.style, style)
  element.append(...children)
  return element
}
