// Deliberately NOT a 'use server' module: see board-access-repository.ts.
import { compact, omit, uniq } from 'lodash'
import prisma from '@/clients/prisma'
import { QUAD_CHARTS } from '@/constants/quad-charts'
import { BoardRole } from '@/enums'
import {
  withBoardLock,
  withSharedBoardLock,
} from '@/server/board/with-board-lock'
import {
  endIfTooSmall,
  getTailPosition,
} from '@/server/card-group/restore-utils'
import { ANONYMOUS, NOTES_COLUMN } from '@/utils/canvas/constants'
import { placeByColumn } from '@/utils/canvas/place-by-column'
import { planColumns, planQuadrants } from '@/utils/canvas/plan-columns'
import { sortIntoQuadrants, toQuadChart } from '@/utils/canvas/quad-chart'
import { findRoom, findRoomForChart } from '@/utils/canvas/room'
import { buildDefaultColumnData, buildNotesColumn } from '@/utils/column-utils'
import type { AddNotesParams, DeleteNotesParams, QuadrantName } from './types'
import type {
  NewNote,
  NoteColors,
  Places,
  Point,
  QuadChart,
} from '@/utils/canvas/types'
import type { Prisma } from '@prisma/client'

type Tx = Prisma.TransactionClient

export async function findOwnerTier(boardId: string) {
  const owner = await prisma.boardMember.findFirst({
    where: { role: BoardRole.OWNER, settings: { retroSessionId: boardId } },
    select: { user: { select: { paymentTier: true } } },
  })
  return owner?.user.paymentTier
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

/** Leaves out notes of other boards. */
export const colorNotes = (boardId: string, colors: NoteColors) =>
  prisma.$transaction(
    uniq(Object.values(colors)).map(color =>
      prisma.card.updateMany({
        where: {
          id: { in: Object.keys(colors).filter(id => colors[id] === color) },
          retroSessionId: boardId,
        },
        data: { color },
      }),
    ),
  )

const withSomePlace = <T extends { at?: Point }>(item: T) => ({
  ...item,
  at: item.at ?? { x: 0, y: 0 },
})

const findSettings = (tx: Tx, boardId: string) =>
  tx.boardSettings.findUniqueOrThrow({
    where: { retroSessionId: boardId },
    select: {
      id: true,
      isCanvas: true,
      isCanvasEnabled: true,
      canvasAnonymous: true,
      isCardAuthoringEnabled: true,
      quadChart: true,
      columns: {
        select: { id: true, columnType: true, index: true, label: true },
        orderBy: { index: 'asc' },
      },
    },
  })

const withPlace = <
  T extends { canvasX: number | null; canvasY: number | null },
>({
  canvasX,
  canvasY,
  ...item
}: T) => ({
  ...item,
  at:
    canvasX === null || canvasY === null
      ? undefined
      : { x: canvasX, y: canvasY },
})

/** All there is on a board. What has never been on a canvas is nowhere yet. */
async function findContent(tx: Tx, boardId: string) {
  const [cards, groups] = await Promise.all([
    tx.card.findMany({
      where: { retroSessionId: boardId },
      select: {
        id: true,
        content: true,
        createdAt: true,
        column: true,
        position: true,
        cardGroupId: true,
        canvasX: true,
        canvasY: true,
      },
    }),
    tx.cardGroup.findMany({
      where: { retroSessionId: boardId },
      select: {
        id: true,
        label: true,
        column: true,
        position: true,
        canvasX: true,
        canvasY: true,
      },
    }),
  ])
  const groupIds = new Set(cards.map(card => card.cardGroupId))
  return {
    cards: cards.map(card => ({
      ...withPlace(card),
      cardGroupId: card.cardGroupId ?? undefined,
    })),
    // Those with nothing in them aren't on the canvas.
    groups: groups
      .filter(group => groupIds.has(group.id))
      .map(group => withPlace(group)),
  }
}

const hasNoPlace = (note: NewNote) => note.x === undefined

/** Gives those that have no place one that is free, in the order they came. */
async function findPlaces(tx: Tx, boardId: string, notes: NewNote[]) {
  const contents = notes.filter(note => hasNoPlace(note)).map(n => n.content)
  if (contents.length === 0) return notes

  const { cards, groups } = await findContent(tx, boardId)
  const spots = findRoom(contents, {
    cards: cards.map(card => withSomePlace(card)),
    groups: groups.map(group => withSomePlace(group)),
  })
  return notes.map(note =>
    hasNoPlace(note) ? { ...note, ...spots.shift() } : note,
  )
}

/**
 * Adds notes, oldest first. The browser makes their ids, so sending them again
 * adds nothing twice. Returns them as they are now, and all of the board's
 * columns if these are the first notes and got a column of their own.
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
    const settings = await findSettings(tx, boardId)
    const { canvasAnonymous, isCardAuthoringEnabled, columns } = settings
    const isFirst = !columns.some(
      ({ columnType }) => columnType === NOTES_COLUMN,
    )
    if (isFirst) {
      await tx.boardColumn.createMany({
        data: { ...buildNotesColumn(), boardSettingsId: settings.id },
        // Someone else can be adding the first one too.
        skipDuplicates: true,
      })
    }
    const placed = await findPlaces(tx, boardId, notes)
    const position = await getTailPosition(tx, boardId, NOTES_COLUMN)
    const now = Date.now()

    await tx.card.createMany({
      data: placed.map((note, i) => {
        // It may have been turned off since the note was written.
        const isAnonymous = canvasAnonymous || !!note.isAnonymous
        return {
          id: note.id,
          content: note.content,
          canvasX: note.x,
          canvasY: note.y,
          // People tend to stick to one, which would say who wrote what.
          color:
            isAnonymous || !isCardAuthoringEnabled ? undefined : note.color,
          column: NOTES_COLUMN,
          position: position + i,
          creatorId,
          createdBy: isAnonymous ? ANONYMOUS : creatorName,
          isAnonymous,
          retroSessionId: boardId,
          // Notes in a group and in a column go by age.
          createdAt: new Date(now + i),
        }
      }),
      skipDuplicates: true,
    })
    await touchBoard(tx, boardId)
    const cards = await tx.card.findMany({
      where: {
        id: { in: notes.map(note => note.id) },
        retroSessionId: boardId,
        creatorId,
      },
      orderBy: { createdAt: 'asc' },
      include: { actionItems: true, comments: true },
    })
    return {
      cards,
      newColumns: isFirst ? await findColumns(tx, settings.id) : undefined,
    }
  })
}

/**
 * Deletes notes, and with them the groups that are then too small. Unless it
 * `includesOthers`, it leaves out what someone else wrote. `places` is where the
 * last note of a group stays.
 */
export const deleteNotes = ({
  boardId,
  userId,
  ids,
  places,
  includesOthers,
}: DeleteNotesParams & { includesOthers: boolean }) =>
  withBoardLock(boardId, async tx => {
    const notes = await tx.card.findMany({
      where: {
        id: { in: ids },
        retroSessionId: boardId,
        creatorId: includesOthers ? undefined : userId,
      },
      select: { id: true, cardGroupId: true },
    })
    const deletedIds = notes.map(note => note.id)
    await tx.card.deleteMany({ where: { id: { in: deletedIds } } })

    const endedGroups = []
    for (const groupId of uniq(compact(notes.map(n => n.cardGroupId)))) {
      endedGroups.push(await endIfTooSmall(tx, boardId, groupId))
    }
    await savePlaces(tx, boardId, places)
    return { deletedIds, endedGroups: compact(endedGroups) }
  })

const findColumns = (tx: Tx, boardSettingsId: string) =>
  tx.boardColumn.findMany({
    where: { boardSettingsId },
    orderBy: { index: 'asc' },
  })

// Boards that nothing happens on are deleted after a while.
const touchBoard = (tx: Tx, boardId: string) =>
  tx.retroSession.update({
    where: { id: boardId },
    data: { updatedAt: new Date() },
  })

const setToColumns = (tx: Tx, settingsId: string) =>
  tx.boardSettings.update({
    where: { id: settingsId },
    data: { isCanvas: false },
  })

/** In one go, however many there are. */
async function saveNewPlaces(tx: Tx, places: Places) {
  const ids = Object.keys(places)
  if (ids.length === 0) return
  const xs = ids.map(id => places[id].x)
  const ys = ids.map(id => places[id].y)
  await tx.$executeRaw`
    UPDATE "Card" AS item SET "canvasX" = place."x", "canvasY" = place."y"
    FROM unnest(${ids}::text[], ${xs}::int[], ${ys}::int[]) AS place("id", "x", "y")
    WHERE item."id" = place."id"`
  await tx.$executeRaw`
    UPDATE "CardGroup" AS item SET "canvasX" = place."x", "canvasY" = place."y"
    FROM unnest(${ids}::text[], ${xs}::int[], ${ys}::int[]) AS place("id", "x", "y")
    WHERE item."id" = place."id"`
}

/** Shows everyone the canvas, with what is in the columns on it, if it is on. */
export async function showCanvas(boardId: string) {
  return withBoardLock(boardId, async tx => {
    const settings = await findSettings(tx, boardId)
    const { id, isCanvas, isCanvasEnabled, columns } = settings
    if (isCanvas || !isCanvasEnabled) return

    const content = await findContent(tx, boardId)
    const types = columns.map(column => column.columnType)
    await saveNewPlaces(tx, placeByColumn(content, types))
    // Unless the setting was turned off in the meantime.
    await tx.boardSettings.updateMany({
      where: { id, isCanvasEnabled: true },
      data: { isCanvas: true },
    })
    await touchBoard(tx, boardId)
  })
}

/** Shows everyone the columns, with what is on the canvas in them. */
export async function showColumns(boardId: string) {
  return withBoardLock(boardId, async tx => {
    const settings = await findSettings(tx, boardId)
    if (settings.isCanvas) await leaveCanvas(tx, boardId, settings)
  })
}

async function leaveCanvas(
  tx: Tx,
  boardId: string,
  { id, columns }: Awaited<ReturnType<typeof findSettings>>,
) {
  // Boards that were made as a canvas had no other column.
  if (columns.every(({ columnType }) => columnType === NOTES_COLUMN)) {
    await tx.boardColumn.createMany({
      data: buildDefaultColumnData().map(column => ({
        ...column,
        index: column.index + columns.length,
        boardSettingsId: id,
      })),
    })
  }
  await setToColumns(tx, id)
  await touchBoard(tx, boardId)
}

async function replaceColumns(
  tx: Tx,
  boardSettingsId: string,
  made: Omit<Prisma.BoardColumnCreateManyInput, 'boardSettingsId'>[],
  kept: { id: string; index: number }[],
) {
  await tx.boardColumn.deleteMany({
    where: { boardSettingsId, id: { notIn: kept.map(column => column.id) } },
  })
  for (const { id, index } of kept) {
    await tx.boardColumn.update({ where: { id }, data: { index } })
  }
  await tx.boardColumn.createMany({
    data: made.map(column => ({ ...column, boardSettingsId })),
  })
}

/**
 * Shows everyone the columns, with each group on the canvas as one of them.
 * Does nothing if somebody else has just done it.
 */
export async function turnIntoColumns(boardId: string) {
  return withBoardLock(boardId, async tx => {
    const settings = await findSettings(tx, boardId)
    if (!settings.isCanvas) return

    const { cards, groups } = await findContent(tx, boardId)
    const { made, kept } = planColumns(
      { cards, groups: groups.map(group => withSomePlace(group)) },
      settings.columns,
    )
    // Someone has just taken the last group apart.
    if (made.length === 0) return leaveCanvas(tx, boardId, settings)

    await replaceColumns(
      tx,
      settings.id,
      made.map(column => omit(column, 'cardIds')),
      kept,
    )
    // In one go, however many there are. Back on the canvas they get a place
    // with the rest of their column: where they were before is out of date.
    const moves = made.flatMap(({ columnType, cardIds }) =>
      cardIds.map((id, i) => ({ id, columnType, position: i + 1 })),
    )
    await tx.$executeRaw`
      UPDATE "Card" AS card
      SET "column" = move."column",
          "position" = move."position",
          "cardGroupId" = NULL,
          "canvasX" = NULL,
          "canvasY" = NULL
      FROM unnest(
        ${moves.map(move => move.id)}::text[],
        ${moves.map(move => move.columnType)}::text[],
        ${moves.map(move => move.position)}::float8[]
      ) AS move("id", "column", "position")
      WHERE card."id" = move."id"`
    await tx.cardGroup.deleteMany({ where: { retroSessionId: boardId } })
    await setToColumns(tx, settings.id)
    await touchBoard(tx, boardId)
  })
}

const saveQuadChart = (tx: Tx, settingsId: string, quadChart: QuadChart) =>
  tx.boardSettings.update({ where: { id: settingsId }, data: { quadChart } })

/**
 * Puts a quad chart behind the notes, or takes it away. The one that was there
 * last comes back as it was. In place of another one, it is empty: what was in
 * that goes beside it.
 */
export async function showQuadChart(
  boardId: string,
  template: QuadChart['template'] | null,
) {
  return withBoardLock(boardId, async tx => {
    const settings = await findSettings(tx, boardId)
    const last = toQuadChart(settings.quadChart)
    if (!settings.isCanvas) return
    if (!template || template === last?.template) {
      if (last) {
        await saveQuadChart(tx, settings.id, { ...last, isOn: !!template })
      }
      return
    }

    const { cards, groups } = await findContent(tx, boardId)
    const board = {
      cards: cards.map(card => withSomePlace(card)),
      groups: groups.map(group => withSomePlace(group)),
    }
    const { x, y } = last ?? findRoomForChart(board)
    const sorted = sortIntoQuadrants({ ...board, chart: last })
    const takeOut = <T extends { id: string; at?: Point }>(item: T) =>
      item.id in sorted ? { ...item, at: undefined } : item
    await saveNewPlaces(
      tx,
      placeByColumn(
        {
          cards: cards.map(card => takeOut(card)),
          groups: groups.map(group => takeOut(group)),
        },
        settings.columns.map(column => column.columnType),
      ),
    )
    const names = QUAD_CHARTS.find(
      chart => chart.template === template,
    )!.quadrants.map(({ name }) => name)
    await saveQuadChart(tx, settings.id, { template, isOn: true, x, y, names })
    await touchBoard(tx, boardId)
  })
}

/**
 * Returns the chart as it is then. It keeps its names if there is another one by
 * now, or none.
 */
export async function renameQuadrant(
  boardId: string,
  { template, quadrant, name }: QuadrantName,
) {
  return withBoardLock(boardId, async tx => {
    const { id, quadChart } = await findSettings(tx, boardId)
    const chart = toQuadChart(quadChart)
    if (chart?.template !== template) return chart

    const renamed = { ...chart, names: chart.names.with(quadrant, name) }
    await saveQuadChart(tx, id, renamed)
    return renamed
  })
}

/**
 * Shows everyone the columns, with each quadrant as one of them. Everything
 * keeps its place on the canvas, for when they go back to it. Returns false if
 * there is no chart to do it with.
 */
export async function turnQuadrantsIntoColumns(boardId: string) {
  return withBoardLock(boardId, async tx => {
    const settings = await findSettings(tx, boardId)
    // Somebody else has just done it.
    if (!settings.isCanvas) return true
    const chart = toQuadChart(settings.quadChart)
    if (!chart?.isOn) return false

    const { cards, groups } = await findContent(tx, boardId)
    const { made, kept } = planQuadrants(
      {
        cards: cards.map(card => withSomePlace(card)),
        groups: groups.map(group => withSomePlace(group)),
        chart,
      },
      settings.columns,
    )
    await replaceColumns(
      tx,
      settings.id,
      made.map(column => omit(column, 'cardIds', 'itemIds')),
      kept,
    )
    // The notes in a group go along with it.
    const moves = made.flatMap(({ columnType, itemIds }) =>
      itemIds.flatMap((itemId, i) =>
        [
          itemId,
          ...cards.filter(card => card.cardGroupId === itemId).map(c => c.id),
        ].map(id => ({ id, columnType, position: i + 1 })),
      ),
    )
    const ids = moves.map(move => move.id)
    const types = moves.map(move => move.columnType)
    const positions = moves.map(move => move.position)
    await tx.$executeRaw`
      UPDATE "Card" AS item
      SET "column" = move."column", "position" = move."position"
      FROM unnest(${ids}::text[], ${types}::text[], ${positions}::float8[])
        AS move("id", "column", "position")
      WHERE item."id" = move."id"`
    await tx.$executeRaw`
      UPDATE "CardGroup" AS item
      SET "column" = move."column", "position" = move."position"
      FROM unnest(${ids}::text[], ${types}::text[], ${positions}::float8[])
        AS move("id", "column", "position")
      WHERE item."id" = move."id"`
    // A note in a group keeps the column it came from, which may be gone.
    await tx.$executeRaw`
      UPDATE "Card" AS card
      SET "column" = grouped."column"
      FROM "CardGroup" AS grouped
      WHERE card."cardGroupId" = grouped."id"
        AND card."retroSessionId" = ${boardId}
        AND card."column" <> ALL(${[...made, ...kept].map(column => column.columnType)}::text[])`
    await setToColumns(tx, settings.id)
    await touchBoard(tx, boardId)
    return true
  })
}
