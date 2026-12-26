const MIRROR_PROPERTIES = [
  'direction',
  'box-sizing',
  'width',
  'overflow-x',
  'overflow-y',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'font-style',
  'font-variant',
  'font-weight',
  'font-stretch',
  'font-size',
  'font-size-adjust',
  'line-height',
  'font-family',
  'text-align',
  'text-transform',
  'text-indent',
  'text-decoration',
  'letter-spacing',
  'word-spacing',
  'tab-size',
  'word-break',
] as const

/**
 * Returns a DOMRect-like object for the caret position inside a text element,
 * in viewport coordinates. Uses a hidden mirror div to measure.
 */
export function getCaretRect(
  element: HTMLTextAreaElement | HTMLInputElement,
  position: number,
): DOMRect {
  const div = document.createElement('div')
  const computed = getComputedStyle(element)

  div.style.position = 'absolute'
  div.style.visibility = 'hidden'
  div.style.whiteSpace = 'pre-wrap'
  div.style.overflowWrap = 'break-word'
  div.style.height = 'auto'
  div.style.overflow = 'hidden'
  div.style.borderStyle = 'solid'

  for (const prop of MIRROR_PROPERTIES) {
    div.style.setProperty(prop, computed.getPropertyValue(prop))
  }

  const textBefore = element.value.slice(0, position)
  div.textContent = textBefore

  const span = document.createElement('span')
  span.textContent = element.value.slice(position) || '\u200B'
  div.append(span)

  document.body.append(div)

  const elRect = element.getBoundingClientRect()
  const divRect = div.getBoundingClientRect()
  // What comes after the caret can go on for more lines.
  const spanRect = span.getClientRects()[0] ?? span.getBoundingClientRect()

  // The canvas can be zoomed in or out, unlike the mirror.
  const scale = elRect.width / element.offsetWidth || 1
  const down = spanRect.top - divRect.top - element.scrollTop
  const along = spanRect.left - divRect.left - element.scrollLeft

  div.remove()

  return DOMRect.fromRect({
    x: elRect.left + along * scale,
    y: elRect.top + down * scale,
    width: 0,
    height: spanRect.height * scale,
  })
}
