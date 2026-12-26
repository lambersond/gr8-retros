/** What a field would have in it with this in place of what is selected, and
 * where the caret goes. */
export function insertAtCaret(
  field: HTMLTextAreaElement | HTMLInputElement,
  text: string,
): [value: string, caret: number] {
  const start = field.selectionStart ?? 0
  const end = field.selectionEnd ?? 0
  return [
    field.value.slice(0, start) + text + field.value.slice(end),
    start + text.length,
  ]
}
