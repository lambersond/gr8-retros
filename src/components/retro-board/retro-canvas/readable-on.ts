// How light it is: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
const toLinear = (part: number) =>
  part <= 0.040_45 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
// Here black and white are as easy to read as each other.
const MIDDLE = 0.179

/** Black or white, whichever is easier to read on a color. People pick their own. */
export function readableOn(hex: string) {
  const [red, green, blue] = [1, 3, 5].map(start =>
    toLinear(Number.parseInt(hex.slice(start, start + 2), 16) / 255),
  )
  const lightness = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  return lightness > MIDDLE ? '#000000' : '#ffffff'
}
