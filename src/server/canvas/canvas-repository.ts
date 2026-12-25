// Deliberately NOT a 'use server' module: see board-access-repository.ts.
import { omit } from 'lodash'
import prisma from '@/clients/prisma'
import { BoardRole } from '@/enums'
import {
  withBoardLock,
  withSharedBoardLock,
} from '@/server/board/with-board-lock'
import { getTailPosition } from '@/server/card-group/restore-utils'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
import { planColumns } from '@/utils/canvas/plan-columns'
import { findRoom } from '@/utils/canvas/room'
import type { AddNotesParams } from './types'
import type { CanvasGroup, NewNote, Places } from '@/utils/canvas/types'
import type { Prisma } from '@prisma/client'

type Tx = Prisma.TransactionClient

export async function findPaymentTier(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { paymentTier: true },
  })
  return user?.paymentTier
}

export async function findOwnerTier(boardId: string) {
  const owner = await prisma.boardMember.findFirst({
    where: { role: BoardRole.OWNER, settings: { retroSessionId: boardId } },
    select: { user: { select: { paymentTier: true } } },
  })
  return owner?.user.paymentTier
}

export async function isCanvas(tx: Tx, boardId: string) {
  const settings = await tx.boardSettings.findUnique({
    where: { retroSessionId: boardId },
    select: { isCanvas: true },
  })
  return !!settings?.isCanvas
}

/** Each place is that of a card or of a group. Leaves out other boards'. */
export async function savePlaces(tx: Tx, boardId: string, places: Places = {}) {
  for (const [id, { x, y }] of Object.entries(places)) {
    const change = {
      where: { id, retroSessionId: boardId },
      data: { canvasX: x, canvasY: y },
    }
    await tx.card.updateMany(change)
    await tx.cardGroup.updateMany(change)
  }
}

export const movePlaces = (boardId: string, places: Places) =>
  prisma.$transaction(tx => savePlaces(tx, boardId, places))

// Where a new note goes: the canvas's one column. A note can still be on its way
// when the canvas becomes columns. It then goes with those that weren't in a
// group, or else in the last column.
async function findNotesColumn(tx: Tx, boardId: string) {
  const columns = await tx.boardColumn.findMany({
    where: { settings: { retroSessionId: boardId } },
    select: { columnType: true },
    orderBy: { index: 'asc' },
  })
  const types = columns.map(column => column.columnType)
  return types.includes(NOTES_COLUMN) ? NOTES_COLUMN : types.at(-1)
}

async function findGroups(tx: Tx, boardId: string): Promise<CanvasGroup[]> {
  const groups = await tx.cardGroup.findMany({
    where: { retroSessionId: boardId },
    select: { id: true, label: true, canvasX: true, canvasY: true },
  })
  return groups.map(({ id, label, canvasX, canvasY }) => ({
    id,
    label,
    at: { x: canvasX ?? 0, y: canvasY ?? 0 },
  }))
}

const hasNoPlace = (note: NewNote) => note.x === undefined

/** Gives those that have no place one that is free, in the order they came. */
async function findPlaces(tx: Tx, boardId: string, notes: NewNote[]) {
  const contents = notes.filter(note => hasNoPlace(note)).map(n => n.content)
  if (contents.length === 0) return notes

  const cards = await tx.card.findMany({
    where: { retroSessionId: boardId },
    select: {
      id: true,
      content: true,
      createdAt: true,
      cardGroupId: true,
      canvasX: true,
      canvasY: true,
    },
  })
  const groupIds = new Set(cards.map(card => card.cardGroupId))
  const groups = await findGroups(tx, boardId)
  const spots = findRoom(contents, {
    cards: cards.map(({ canvasX, canvasY, cardGroupId, ...card }) => ({
      ...card,
      cardGroupId: cardGroupId ?? undefined,
      at: { x: canvasX ?? 0, y: canvasY ?? 0 },
    })),
    // Those with nothing in them aren't on the canvas.
    groups: groups.filter(group => groupIds.has(group.id)),
  })
  return notes.map(note =>
    hasNoPlace(note) ? { ...note, ...spots.shift() } : note,
  )
}

/**
 * Adds notes, oldest first. The browser makes their ids, so sending them again
 * adds nothing twice. Returns them as they are now.
 */
export async function addNotes({
  boardId,
  creatorId,
  creatorName,
  notes,
}: AddNotesParams) {
  // To find a place, nobody else can be putting something there.
  const withLock = notes.some(note => hasNoPlace(note))
    ? withBoardLock
    : withSharedBoardLock

  return withLock(boardId, async tx => {
    const placed = await findPlaces(tx, boardId, notes)
    const column = (await findNotesColumn(tx, boardId)) ?? NOTES_COLUMN
    const position = await getTailPosition(tx, boardId, column)
    const now = Date.now()

    await tx.card.createMany({
      data: placed.map(({ id, content, x, y }, i) => ({
        id,
        content,
        canvasX: x,
        canvasY: y,
        column,
        position: position + i,
        creatorId,
        createdBy: creatorName,
        retroSessionId: boardId,
        // Notes in a group and in a column go by age.
        createdAt: new Date(now + i),
      })),
      skipDuplicates: true,
    })
    await tx.retroSession.update({
      where: { id: boardId },
      data: { updatedAt: new Date() },
    })
    return tx.card.findMany({
      where: {
        id: { in: notes.map(note => note.id) },
        retroSessionId: boardId,
        creatorId,
      },
      orderBy: { createdAt: 'asc' },
      include: { actionItems: true, comments: true },
    })
  })
}

/** Does nothing if somebody else has just done it. */
export async function turnIntoColumns(boardId: string) {
  return withBoardLock(boardId, async tx => {
    const settings = await tx.boardSettings.findUnique({
      where: { retroSessionId: boardId, isCanvas: true },
      select: { id: true },
    })
    if (!settings) return

    const cards = await tx.card.findMany({
      where: { retroSessionId: boardId },
      select: { id: true, createdAt: true, cardGroupId: true },
    })
    const groups = await findGroups(tx, boardId)
    const columns = planColumns({ cards, groups })

    await tx.boardColumn.deleteMany({ where: { boardSettingsId: settings.id } })
    await tx.boardColumn.createMany({
      data: columns.map(column => ({
        ...omit(column, 'cardIds'),
        boardSettingsId: settings.id,
      })),
    })
    // In one go, however many there are.
    const moves = columns.flatMap(({ columnType, cardIds }) =>
      cardIds.map((id, i) => ({ id, columnType, position: i + 1 })),
    )
    await tx.$executeRaw`
      UPDATE "Card" AS card
      SET "column" = move."column",
          "position" = move."position",
          "cardGroupId" = NULL
      FROM unnest(
        ${moves.map(move => move.id)}::text[],
        ${moves.map(move => move.columnType)}::text[],
        ${moves.map(move => move.position)}::float8[]
      ) AS move("id", "column", "position")
      WHERE card."id" = move."id"`
    await tx.cardGroup.deleteMany({ where: { retroSessionId: boardId } })
    await tx.boardSettings.update({
      where: { id: settings.id },
      data: { isCanvas: false },
    })
    await tx.retroSession.update({
      where: { id: boardId },
      data: { updatedAt: new Date() },
    })
  })
}
