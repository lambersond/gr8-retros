/**
 * @jest-environment node
 */
/* eslint-disable unicorn/no-null -- what Prisma answers */
import { prismaMock } from '../../../jest.setup'
import {
  addNotes,
  colorNotes,
  deleteNotes,
  endCanvas,
  movePlaces,
  renameQuadrant,
  requireUnlocked,
  showQuadChart,
  switchView,
  turnIntoColumns,
  turnQuadrantsIntoColumns,
} from './canvas-service'
import { BoardRole, PaymentTier } from '@/enums'
import { publishMessageToChannel } from '@/lib/ably'
import { ForbiddenError } from '@/lib/errors'
import {
  LANE_WIDTH,
  NOTES_COLUMN,
  QUADRANT_WIDTH,
} from '@/utils/canvas/constants'
import type { NewNote, Point, QuadChart } from '@/utils/canvas/types'

jest.mock('@/lib/ably', () => ({ publishMessageToChannel: jest.fn() }))

const { FREE, SUPPORTER } = PaymentTier

const given = ({
  isCanvas = true,
  isCanvasEnabled = true,
  canvasAnonymous = false,
  hasNames = true,
  columns = [NOTES_COLUMN],
  owners = SUPPORTER,
  role = BoardRole.MEMBER,
  quadChart = null,
}: {
  isCanvas?: boolean
  isCanvasEnabled?: boolean
  canvasAnonymous?: boolean
  hasNames?: boolean
  columns?: string[]
  owners?: PaymentTier
  role?: BoardRole
  quadChart?: QuadChart | null
}) => {
  const board = {
    id: 'board-1',
    settings: {
      id: 'settings-1',
      isCanvas,
      isPrivate: false,
      privateOpenAccess: false,
      ownerId: 'owner',
      members: [{ role, user: { id: 'me' } }],
    },
  }
  prismaMock.retroSession.findUnique.mockResolvedValue(board as never)
  prismaMock.boardMember.findFirst.mockResolvedValue({
    user: { paymentTier: owners },
  } as never)
  prismaMock.boardSettings.findUniqueOrThrow.mockResolvedValue({
    id: 'settings-1',
    isCanvas,
    isCanvasEnabled,
    canvasAnonymous,
    isCardAuthoringEnabled: hasNames,
    quadChart,
    columns: columns.map((columnType, index) => ({
      id: `id-${columnType}`,
      columnType,
      index,
    })),
  } as never)
  return board as never
}

const NOTES = [{ id: 'n', content: 'Slow builds', x: 0, y: 0 }]
const add = (notes: NewNote[] = NOTES) =>
  addNotes({
    boardId: 'board-1',
    creatorId: 'me',
    creatorName: 'Ann',
    notes,
  })

const remove = (ids: string[], places = {}) =>
  deleteNotes({ boardId: 'board-1', userId: 'me', ids, places })

const nowhere = { canvasX: null, canvasY: null }
const createdAt = new Date()
/** What is on the board: a pair in a group, and a card on its own. */
const givenContent = () => {
  const card = (id: string, column: string, cardGroupId?: string) => ({
    id,
    column,
    cardGroupId,
    content: '',
    position: 1,
    createdAt,
    ...nowhere,
  })
  prismaMock.card.findMany.mockResolvedValue([
    card('a', 'GOOD', 'g'),
    card('b', 'BAD', 'g'),
    card('loose', 'BAD'),
  ] as never)
  prismaMock.cardGroup.findMany.mockResolvedValue([
    { id: 'g', label: 'Builds', column: 'GOOD', position: 1, ...nowhere },
    { id: 'empty', label: '', column: 'GOOD', position: 2, ...nowhere },
  ] as never)
}

const { update, updateMany } = prismaMock.boardSettings
const shown = () =>
  [...update.mock.calls, ...updateMany.mock.calls].map(([args]) => args.data)
const savedCharts = () => shown().map(data => data.quadChart)
const onCanvas = (places: Record<string, Point>, groupAt: Point) => {
  const place = ({ x, y }: Point) => ({ canvasX: x, canvasY: y })
  const item = (id: string, at: Point) => ({
    id,
    column: 'GOOD',
    position: 1,
    createdAt,
    ...place(at),
  })
  prismaMock.card.findMany.mockResolvedValue([
    ...Object.entries(places).map(([id, at]) => ({
      ...item(id, at),
      content: '',
    })),
    {
      ...item('in-group', { x: 0, y: 0 }),
      content: '',
      cardGroupId: 'g',
    },
  ] as never)
  prismaMock.cardGroup.findMany.mockResolvedValue([
    { ...item('g', groupAt), label: 'Builds' },
  ] as never)
}
const BOARD_CHANGED = { data: { type: 'BOARD_CHANGED' } }

describe('server/canvas/canvas-service', () => {
  beforeEach(() => {
    jest.mocked(publishMessageToChannel).mockClear()
    prismaMock.$transaction.mockImplementation((run: unknown) =>
      Array.isArray(run)
        ? Promise.all(run)
        : (run as (tx: typeof prismaMock) => Promise<unknown>)(prismaMock),
    )
    for (const write of [
      prismaMock.card.createMany,
      prismaMock.card.updateMany,
      prismaMock.card.deleteMany,
      prismaMock.boardColumn.createMany,
      prismaMock.boardColumn.deleteMany,
      update,
      updateMany,
      prismaMock.$executeRaw,
    ])
      write.mockClear()
    prismaMock.card.findMany.mockResolvedValue([{ id: 'n' }] as never)
    prismaMock.card.aggregate.mockResolvedValue({
      _max: { position: 2 },
    } as never)
    prismaMock.cardGroup.aggregate.mockResolvedValue({
      _max: { position: 0 },
    } as never)
    prismaMock.cardGroup.findMany.mockResolvedValue([])
    prismaMock.boardColumn.findMany.mockResolvedValue([])
  })

  it.each([
    ['a canvas while its owner has a plan', {}, true],
    ['no canvas without that', { owners: FREE }, false],
    ['a free board with columns', { isCanvas: false, owners: FREE }, true],
  ])('lets people change %s', async (_, situation, isAllowed) => {
    const change = requireUnlocked(given(situation))
    await (isAllowed
      ? expect(change).resolves.toBeUndefined()
      : expect(change).rejects.toThrow(ForbiddenError))
  })

  it('saves nothing on a locked canvas', async () => {
    given({ owners: FREE })

    await expect(add()).rejects.toThrow(ForbiddenError)
    await expect(
      movePlaces('board-1', 'me', { n: { x: 0, y: 0 } }),
    ).rejects.toThrow(ForbiddenError)
    await expect(colorNotes('board-1', 'me', { n: 'blue' })).rejects.toThrow(
      ForbiddenError,
    )
    await expect(remove(['n'])).rejects.toThrow(ForbiddenError)

    expect(prismaMock.card.createMany).not.toHaveBeenCalled()
    expect(prismaMock.card.updateMany).not.toHaveBeenCalled()
    expect(prismaMock.card.deleteMany).not.toHaveBeenCalled()
    expect(publishMessageToChannel).not.toHaveBeenCalled()
  })

  it('adds notes at the end of their column and tells everyone', async () => {
    given({ columns: ['GOOD', NOTES_COLUMN] })

    await expect(add()).resolves.toEqual([{ id: 'n' }])

    const [args] = prismaMock.card.createMany.mock.lastCall ?? []
    expect(args).toMatchObject({
      data: [
        {
          id: 'n',
          column: NOTES_COLUMN,
          position: 3,
          creatorId: 'me',
          createdBy: 'Ann',
          isAnonymous: false,
        },
      ],
      skipDuplicates: true,
    })
    expect(prismaMock.boardColumn.createMany).not.toHaveBeenCalled()
    expect(publishMessageToChannel).toHaveBeenCalledWith('board-1', [
      { data: { type: 'ADD_CARD', payload: { id: 'n' } } },
    ])
  })

  it('makes the column for the first notes, and tells everyone of it first', async () => {
    given({ columns: ['GOOD', 'BAD'] })
    const all = [{ columnType: 'GOOD' }, { columnType: NOTES_COLUMN }]
    prismaMock.boardColumn.findMany.mockResolvedValue(all as never)

    await add()

    const [args] = prismaMock.boardColumn.createMany.mock.lastCall ?? []
    expect(args).toMatchObject({
      data: { columnType: NOTES_COLUMN, index: -1 },
      skipDuplicates: true,
    })
    expect(publishMessageToChannel).toHaveBeenCalledWith('board-1', [
      { data: { type: 'UPDATE_COLUMNS', payload: all } },
      { data: { type: 'ADD_CARD', payload: { id: 'n' } } },
    ])
  })

  it.each([
    ['while that is on', { canvasAnonymous: true }, {}],
    ['written before it was turned off', {}, { isAnonymous: true }],
  ])('keeps who wrote notes to itself: %s', async (_, situation, note) => {
    given(situation)
    const saved = { id: 'n', creatorId: 'me', isAnonymous: true }
    prismaMock.card.findMany.mockResolvedValue([saved] as never)

    // Whoever wrote it can still change it.
    await expect(add([{ ...NOTES[0], ...note }])).resolves.toEqual([saved])

    const [args] = prismaMock.card.createMany.mock.lastCall ?? []
    expect(args).toMatchObject({
      data: [{ creatorId: 'me', createdBy: 'Anonymous', isAnonymous: true }],
    })
    const [, messages] =
      jest.mocked(publishMessageToChannel).mock.lastCall ?? []
    expect(JSON.stringify(messages)).toContain('"id":"n"')
    expect(JSON.stringify(messages)).not.toContain('"me"')
  })

  it.each([
    ['kept', {}, 'blue'],
    ['left out when ideas are anonymous', { canvasAnonymous: true }, undefined],
    ['left out when names are hidden', { hasNames: false }, undefined],
  ])('a new note has its color %s', async (_, situation, color) => {
    given(situation)

    await add([{ ...NOTES[0], color: 'blue' }])

    const [args] = prismaMock.card.createMany.mock.lastCall ?? []
    expect(args).toMatchObject({ data: [{ id: 'n', color }] })
  })

  it('deletes nobody else’s notes, and ends a group with one left', async () => {
    given({})
    prismaMock.card.findMany.mockResolvedValue([
      { id: 'a', cardGroupId: 'pair' },
      { id: 'b', cardGroupId: null },
    ] as never)
    prismaMock.cardGroup.findFirst.mockResolvedValue({
      id: 'pair',
      column: NOTES_COLUMN,
      retroSessionId: 'board-1',
      cards: [{ id: 'last', column: NOTES_COLUMN }],
    } as never)
    const places = { last: { x: 10, y: 20 } }

    const endedGroups = [
      {
        groupId: 'pair',
        restoredCards: [{ cardId: 'last', column: NOTES_COLUMN, position: 3 }],
      },
    ]
    await expect(remove(['a', 'b'], places)).resolves.toEqual({
      deletedIds: ['a', 'b'],
      endedGroups,
    })

    expect(prismaMock.card.findMany.mock.calls[0][0]?.where).toEqual({
      id: { in: ['a', 'b'] },
      retroSessionId: 'board-1',
      creatorId: 'me',
    })
    expect(prismaMock.card.deleteMany.mock.calls).toEqual([
      [{ where: { id: { in: ['a', 'b'] } } }],
    ])
    expect(prismaMock.cardGroup.delete).toHaveBeenCalledWith({
      where: { id: 'pair' },
    })
    expect(publishMessageToChannel).toHaveBeenCalledWith('board-1', [
      { data: { type: 'DELETE_CARD', payload: { cardId: 'a' } } },
      { data: { type: 'DELETE_CARD', payload: { cardId: 'b' } } },
      { data: { type: 'DELETE_CARD_GROUP', payload: endedGroups[0] } },
      { data: { type: 'MOVE_ITEMS', payload: { places } } },
    ])

    // Again, as nobody heard of it the first time.
    prismaMock.card.findMany.mockResolvedValue([])
    await remove(['a', 'b'], places)
    expect(publishMessageToChannel).toHaveBeenLastCalledWith('board-1', [
      { data: { type: 'MOVE_ITEMS', payload: { places } } },
      { data: { type: 'BOARD_CHANGED' } },
    ])
  })

  it.each([
    [BoardRole.VIEWER, 'me'],
    [BoardRole.MEMBER, 'me'],
    [BoardRole.FACILITATOR, undefined],
    [BoardRole.OWNER, undefined],
  ])('lets a %s delete what was written by %s', async (role, creatorId) => {
    given({ role })
    prismaMock.card.findMany.mockResolvedValue([])

    await remove(['a'], {})

    // Undefined is anyone, on this board alone.
    expect(prismaMock.card.findMany.mock.calls[0][0]?.where).toEqual({
      id: { in: ['a'] },
      retroSessionId: 'board-1',
      creatorId,
    })
  })

  it('colors notes of this board alone, and tells everyone', async () => {
    given({})

    await colorNotes('board-1', 'me', { a: 'blue', b: 'pink', c: 'blue' })

    expect(prismaMock.card.updateMany.mock.calls).toEqual([
      [
        {
          where: { id: { in: ['a', 'c'] }, retroSessionId: 'board-1' },
          data: { color: 'blue' },
        },
      ],
      [
        {
          where: { id: { in: ['b'] }, retroSessionId: 'board-1' },
          data: { color: 'pink' },
        },
      ],
    ])
    const [, messages] =
      jest.mocked(publishMessageToChannel).mock.lastCall ?? []
    expect(messages).toHaveLength(3)
    expect(messages).toContainEqual({
      data: {
        type: 'UPDATE_CARD',
        payload: { cardId: 'b', patch: { color: 'pink' } },
      },
    })
  })

  it('finds a free place for a note from a phone', async () => {
    given({})
    const there = { content: '', canvasX: 24, canvasY: 24 }
    prismaMock.card.findMany.mockResolvedValueOnce([there] as never)

    await add([
      { id: 'phone', content: 'Flaky tests' },
      { id: 'laptop', content: 'Slow builds', x: 900, y: 0 },
    ])

    const [args] = prismaMock.card.createMany.mock.lastCall ?? []
    expect(args).toMatchObject({
      data: [
        { id: 'phone', canvasX: 24 + LANE_WIDTH, canvasY: 24 },
        { id: 'laptop', canvasX: 900, canvasY: 0 },
      ],
    })
  })

  describe('switchView', () => {
    const lead = { role: BoardRole.FACILITATOR }
    const inColumns = { ...lead, isCanvas: false, columns: ['GOOD', 'BAD'] }

    it('puts what is in the columns on the canvas', async () => {
      given(inColumns)
      givenContent()

      await switchView('board-1', 'me', true)

      const [, ids, xs] = prismaMock.$executeRaw.mock.calls.at(-1) ?? []
      expect(ids).toEqual(['g', 'loose'])
      expect(xs).toEqual([expect.any(Number), 24 + LANE_WIDTH])
      expect(shown()).toEqual([{ isCanvas: true }])
      // It can have been turned off while this was busy.
      expect(updateMany.mock.lastCall?.[0].where).toMatchObject({
        isCanvasEnabled: true,
      })
      expect(publishMessageToChannel).toHaveBeenCalledWith(
        'board-1',
        BOARD_CHANGED,
      )
    })

    it('ends the canvas when its setting is turned off', async () => {
      given({ columns: ['GOOD', NOTES_COLUMN] })

      await endCanvas('board-1')

      expect(shown()).toEqual([{ isCanvas: false }])
      expect(publishMessageToChannel).toHaveBeenCalledWith(
        'board-1',
        BOARD_CHANGED,
      )
    })

    it.each([
      ['the setting off', { ...inColumns, isCanvasEnabled: false }],
      ['a canvas already', lead],
    ])('changes nothing with %s', async (_, situation) => {
      given(situation)

      await switchView('board-1', 'me', true)

      expect(shown()).toEqual([])
    })

    it('takes a plan to go to the canvas, but not to go back', async () => {
      given({ ...inColumns, owners: FREE })
      await expect(switchView('board-1', 'me', true)).rejects.toThrow(
        ForbiddenError,
      )

      given({ ...lead, owners: FREE, columns: ['GOOD', NOTES_COLUMN] })
      await switchView('board-1', 'me', false)

      expect(shown()).toEqual([{ isCanvas: false }])
      expect(prismaMock.boardColumn.createMany).not.toHaveBeenCalled()
    })

    it('adds the usual columns to a board that never had any', async () => {
      given(lead)

      await switchView('board-1', 'me', false)

      const [args] = prismaMock.boardColumn.createMany.mock.lastCall ?? []
      expect(args?.data).toMatchObject([
        { index: 1 },
        { index: 2 },
        { index: 3 },
        { index: 4 },
      ])
    })
  })

  describe('turnIntoColumns', () => {
    const situation = {
      role: BoardRole.FACILITATOR,
      owners: FREE,
      columns: ['GOOD', 'BAD'],
    }

    it('makes a column of each group and keeps those still in use', async () => {
      given(situation)
      givenContent()

      await turnIntoColumns('board-1', 'me')

      expect(prismaMock.boardColumn.deleteMany).toHaveBeenCalledWith({
        where: { boardSettingsId: 'settings-1', id: { notIn: ['id-BAD'] } },
      })
      expect(prismaMock.boardColumn.update).toHaveBeenCalledWith({
        where: { id: 'id-BAD' },
        data: { index: 1 },
      })
      const [columns] = prismaMock.boardColumn.createMany.mock.lastCall ?? []
      expect(columns?.data).toMatchObject([
        { label: 'Builds', columnType: 'COLUMN_1', index: 0 },
      ])
      expect(prismaMock.$executeRaw).toHaveBeenLastCalledWith(
        expect.anything(),
        ['a', 'b'],
        ['COLUMN_1', 'COLUMN_1'],
        [1, 2],
      )
      // Back on the canvas they are next to the rest of their column.
      const [sql] = prismaMock.$executeRaw.mock.lastCall ?? []
      expect(String(sql)).toMatch(/"canvasX" = NULL,\s+"canvasY" = NULL/)
      expect(shown()).toEqual([{ isCanvas: false }])
    })

    it.each([
      ['the last group was just taken apart', {}, [{ isCanvas: false }]],
      ['somebody else was first', { isCanvas: false }, []],
    ])('leaves the columns alone when %s', async (_, change, expected) => {
      given({ ...situation, ...change })

      await turnIntoColumns('board-1', 'me')

      expect(prismaMock.boardColumn.deleteMany).not.toHaveBeenCalled()
      expect(shown()).toEqual(expected)
      expect(publishMessageToChannel).toHaveBeenCalledWith(
        'board-1',
        BOARD_CHANGED,
      )
    })
  })

  describe('a quad chart', () => {
    const lead = { role: BoardRole.FACILITATOR }
    const swot: QuadChart = {
      template: 'swot',
      isOn: true,
      x: -1000,
      y: 0,
      names: ['Strong', 'Weak', 'Open', 'Threats'],
    }
    it('goes beside what is there, and moves none of it', async () => {
      given(lead)
      onCanvas({ a: { x: 40, y: 300 } }, { x: 400, y: 100 })

      await showQuadChart('board-1', 'me', 'impact')

      const [chart] = savedCharts() as QuadChart[]
      expect(chart).toMatchObject({
        template: 'impact',
        isOn: true,
        names: ['Quick wins', 'Big projects', 'Fill-ins', 'Not now'],
      })
      expect(chart.x + QUADRANT_WIDTH).toBeLessThan(0)
      // Only the lock on the board.
      expect(prismaMock.$executeRaw).toHaveBeenCalledTimes(1)
      expect(publishMessageToChannel).toHaveBeenCalledWith(
        'board-1',
        BOARD_CHANGED,
      )
    })

    it.each([
      ['hidden', swot, null, { ...swot, isOn: false }],
      ['back as it was', { ...swot, isOn: false }, 'swot' as const, swot],
    ])('is %s', async (_, quadChart, template, expected) => {
      given({ ...lead, quadChart })

      await showQuadChart('board-1', 'me', template)

      expect(savedCharts()).toEqual([expected])
      expect(prismaMock.card.findMany).not.toHaveBeenCalled()
    })

    it('starts empty in place of another one', async () => {
      given({ ...lead, quadChart: swot })
      onCanvas(
        { sorted: { x: -1200, y: 40 }, waiting: { x: 24, y: 24 } },
        { x: -900, y: 40 },
      )

      await showQuadChart('board-1', 'me', 'eisenhower')

      expect(savedCharts()).toEqual([
        {
          ...swot,
          template: 'eisenhower',
          names: ['Do first', 'Schedule', 'Delegate', 'Drop'],
        },
      ])
      const [, ids, xs] = prismaMock.$executeRaw.mock.calls.at(-1) ?? []
      expect(ids).toEqual(['g', 'sorted'])
      for (const x of xs as number[]) expect(x).toBeGreaterThanOrEqual(0)
    })

    it('is part of the plan, but its notes can always become columns', async () => {
      given({ ...lead, owners: FREE, quadChart: swot })

      await expect(showQuadChart('board-1', 'me', 'swot')).rejects.toThrow(
        ForbiddenError,
      )
      await expect(
        renameQuadrant('board-1', 'me', {
          template: 'swot',
          quadrant: 0,
          name: 'Best',
        }),
      ).rejects.toThrow(ForbiddenError)
      expect(shown()).toEqual([])

      onCanvas({}, { x: 0, y: 0 })
      await expect(turnQuadrantsIntoColumns('board-1', 'me')).resolves.toBe(
        true,
      )
    })

    it.each([
      ['another name', 'swot' as const, 'Best'],
      ['none if another chart is up by now', 'impact' as const, 'Strong'],
    ])('gives a quadrant %s', async (_, template, expected) => {
      given({ ...lead, quadChart: swot })

      const chart = await renameQuadrant('board-1', 'me', {
        template,
        quadrant: 0,
        name: 'Best',
      })

      expect(chart).toEqual({
        ...swot,
        names: [expected, 'Weak', 'Open', 'Threats'],
      })
      expect(savedCharts()).toEqual(expected === 'Best' ? [chart] : [])
    })

    it('makes a column of each quadrant, with what is in it', async () => {
      given({ ...lead, quadChart: swot, columns: ['GOOD', 'BAD'] })
      onCanvas(
        { low: { x: -1300, y: 400 }, waiting: { x: 24, y: 24 } },
        { x: -1300, y: 100 },
      )

      await turnQuadrantsIntoColumns('board-1', 'me')

      expect(prismaMock.boardColumn.deleteMany).toHaveBeenCalledWith({
        where: { boardSettingsId: 'settings-1', id: { notIn: ['id-GOOD'] } },
      })
      const [columns] = prismaMock.boardColumn.createMany.mock.lastCall ?? []
      expect(columns?.data).toMatchObject([
        { label: 'Strong', index: 0 },
        { label: 'Weak', index: 1 },
        { label: 'Open', index: 2, columnType: 'COLUMN_3' },
        { label: 'Threats', index: 3 },
      ])
      expect(prismaMock.$executeRaw).toHaveBeenCalledWith(
        expect.anything(),
        ['g', 'in-group', 'low'],
        ['COLUMN_3', 'COLUMN_3', 'COLUMN_3'],
        [1, 1, 2],
      )
      // The chart and every place are still there to go back to.
      expect(shown()).toEqual([{ isCanvas: false }])
      for (const [sql] of prismaMock.$executeRaw.mock.calls) {
        expect(String(sql)).not.toMatch(/canvasX/)
      }
    })

    it.each([
      ['there is none', {}, false],
      ['it is hidden', { quadChart: { ...swot, isOn: false } }, false],
      ['somebody else was first', { isCanvas: false }, true],
    ])('changes no columns when %s', async (_, change, isDone) => {
      given({ ...lead, ...change })

      await expect(turnQuadrantsIntoColumns('board-1', 'me')).resolves.toBe(
        isDone,
      )

      expect(prismaMock.boardColumn.deleteMany).not.toHaveBeenCalled()
      expect(shown()).toEqual([])
    })
  })
})
