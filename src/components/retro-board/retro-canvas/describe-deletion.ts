function describeOthers(count: number, others: number) {
  if (others === 0) return ''
  if (others === count) {
    return count === 1 ? 'It isn’t yours. ' : 'They aren’t yours. '
  }
  return others === 1
    ? 'One of them isn’t yours. '
    : `${others} of them aren’t yours. `
}

/**
 * What to ask before deleting `count` notes, `others` of which someone else wrote.
 * `kept` is how many more were picked that this person can't delete.
 */
export function describeDeletion({
  count,
  others,
  kept,
}: {
  count: number
  others: number
  kept: number
}) {
  if (kept === 0) {
    return {
      title: count === 1 ? 'Delete this note?' : `Delete ${count} notes?`,
      message: `${describeOthers(count, others)}This can’t be undone.`,
    }
  }

  const stays = kept === 1 ? 'The other one stays' : `The other ${kept} stay`
  return {
    title: count === 1 ? 'Delete your note?' : `Delete your ${count} notes?`,
    message: `This can’t be undone. ${stays}: only the person who wrote a note, or a facilitator, can delete it.`,
  }
}
