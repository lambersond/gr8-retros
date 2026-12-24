const MAX_NAME_LENGTH = 40

/**
 * A new group's name until someone gives it one: the text of the card it was
 * started on, cut to a line. Voting shows a group by its name alone, so two
 * groups nobody named still have to read differently there.
 */
export function nameAfterCard(content: string) {
  const text = [...content.trim().replaceAll(/\s+/g, ' ')]
  if (text.length === 0) return 'Group'
  if (text.length <= MAX_NAME_LENGTH) return text.join('')

  const cut = text.slice(0, MAX_NAME_LENGTH - 1).join('')
  const lastSpace = cut.lastIndexOf(' ')
  // Between words, but not when that leaves next to nothing, as before a link.
  const isWordCut = lastSpace > MAX_NAME_LENGTH / 2
  return `${isWordCut ? cut.slice(0, lastSpace) : cut}…`
}
