/**
 * The second (or later) click of a double-click. Worth ignoring on buttons
 * that act at once: by then something else can be under the pointer.
 */
export function isRepeatClick(event: Readonly<{ detail: number }>) {
  return event.detail > 1
}
