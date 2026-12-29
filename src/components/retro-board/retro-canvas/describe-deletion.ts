/** What to ask before deleting notes. Only its writer can delete a note. */
export function describeDeletion(own: number, others: number) {
  if (others === 0) {
    const title = own === 1 ? 'Delete this note?' : `Delete ${own} notes?`
    return { title, message: 'This can’t be undone.' }
  }

  const kept = others === 1 ? 'The other one stays' : `The other ${others} stay`
  return {
    title: own === 1 ? 'Delete your note?' : `Delete your ${own} notes?`,
    message: `This can’t be undone. ${kept}: only the person who wrote a note can delete it.`,
  }
}
