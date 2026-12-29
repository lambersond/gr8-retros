/* eslint-disable unicorn/no-null */
// Deliberately NOT a 'use server' module: every export of one becomes a server
// action clients can call, and these helpers take a live transaction.
import type { RestoredCard } from '@/types'
import type { Prisma } from '@prisma/client'

type Tx = Prisma.TransactionClient

async function getBoardColumnTypes(tx: Tx, retroSessionId: string) {
  const columns = await tx.boardColumn.findMany({
    where: { settings: { retroSessionId } },
    select: { columnType: true },
  })
  return new Set(columns.map(column => column.columnType))
}

// A grouped card keeps the column it came from in `column` (the group's own
// column decides where the group shows), so leaving a group sends it back
// there. If that column has since been removed, it stays where the group was
// rather than becoming orphaned.
function resolveRestoreColumn(
  cardColumn: string,
  groupColumn: string,
  validColumnTypes: Set<string>,
) {
  if (validColumnTypes.size === 0 || validColumnTypes.has(cardColumn)) {
    return cardColumn
  }
  return groupColumn
}

// The next position after every standalone card and group in a column.
export async function getTailPosition(
  tx: Tx,
  retroSessionId: string,
  column: string,
) {
  const [cardMaxResult, groupMaxResult] = await Promise.all([
    tx.card.aggregate({
      where: { retroSessionId, column, cardGroupId: null },
      _max: { position: true },
    }),
    tx.cardGroup.aggregate({
      where: { retroSessionId, column },
      _max: { position: true },
    }),
  ])
  return (
    Math.ceil(
      Math.max(
        cardMaxResult._max.position ?? 0,
        groupMaxResult._max.position ?? 0,
      ),
    ) + 1
  )
}

// Sends each card leaving a group to its restore column, appended in order at
// the end of that column. On a canvas it ends up where the group was, unless it
// is given another place after this: where it was before that is out of date.
export async function restoreGroupCards(
  tx: Tx,
  group: {
    column: string
    retroSessionId: string
    canvasX: number | null
    canvasY: number | null
  },
  cards: { id: string; column: string }[],
): Promise<RestoredCard[]> {
  const validColumnTypes = await getBoardColumnTypes(tx, group.retroSessionId)
  const nextPositions = new Map<string, number>()
  const restored: RestoredCard[] = []

  for (const card of cards) {
    const column = resolveRestoreColumn(
      card.column,
      group.column,
      validColumnTypes,
    )
    const position =
      nextPositions.get(column) ??
      (await getTailPosition(tx, group.retroSessionId, column))
    nextPositions.set(column, position + 1)

    await tx.card.update({
      where: { id: card.id },
      data: {
        cardGroupId: null,
        column,
        position,
        canvasX: group.canvasX,
        canvasY: group.canvasY,
      },
    })
    restored.push({ cardId: card.id, column, position })
  }

  return restored
}

// It takes two to make a group. Ends one that a card was taken out of if that
// leaves fewer, sending the card still in it back to the column it came from.
export async function endIfTooSmall(tx: Tx, boardId: string, groupId?: string) {
  if (!groupId) return
  const group = await tx.cardGroup.findFirst({
    where: { id: groupId, retroSessionId: boardId },
    include: { cards: { select: { id: true, column: true } } },
  })
  // Ended before, but whoever is trying again never heard so.
  if (!group) return { groupId, restoredCards: [] }
  if (group.cards.length > 1) return

  const restoredCards = await restoreGroupCards(tx, group, group.cards)
  await tx.cardGroup.delete({ where: { id: groupId } })
  return { groupId, restoredCards }
}
