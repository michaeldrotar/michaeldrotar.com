export function $<T extends Element = HTMLElement>(
  selector: string,
  within: ParentNode = document,
): T {
  const found = within.querySelector<T>(selector)
  if (!found) throw new Error(`Nothing matches ${selector}`)
  return found
}

export const $$ = <T extends Element = HTMLElement>(
  selector: string,
  within: ParentNode = document,
) => [...within.querySelectorAll<T>(selector)]

/** Whether someone asked their device for less motion. */
export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches

export const random = (from: number, to: number) =>
  from + Math.random() * (to - from)

export const center = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}

export const setStyle = (
  element: HTMLElement,
  style: Record<string, string>,
) => {
  for (const [name, value] of Object.entries(style))
    element.style.setProperty(name, value)
}
