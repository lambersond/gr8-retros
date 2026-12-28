/**
 * @jest-environment node
 */
import { prismaMock } from '../../jest.setup'
import * as actionItemDone from '@/app/api/action-item/done/route'
import * as actionItem from '@/app/api/action-item/route'
import * as cardActionItem from '@/app/api/board/[boardId]/card/[cardId]/action-item/[actionItemId]/route'
import * as cardActionItems from '@/app/api/board/[boardId]/card/[cardId]/action-item/route'
import * as completedCards from '@/app/api/board/[boardId]/cards/completed/route'
import * as cards from '@/app/api/board/[boardId]/cards/route'
import * as content from '@/app/api/board/[boardId]/content/route'
import * as cardDelete from '@/app/api/card/delete/route'
import * as cardDiscussed from '@/app/api/card/discussed/route'
import * as cardEdit from '@/app/api/card/edit/route'
import * as cardUpvote from '@/app/api/card/upvote/route'
import * as comments from '@/app/api/comments/route'
import { BoardRole, PaymentTier } from '@/enums'
import { ForbiddenError } from '@/lib/errors'
import { generateSessionSummary } from '@/server/ai/generate-session-summary'
import * as boardRepository from '@/server/board/board-repository'
import { saveBoardColumns } from '@/server/board-columns/board-columns-service'
import { canvasService } from '@/server/canvas'
import * as cardService from '@/server/card/card-service'
import * as cardGroupService from '@/server/card-group/card-group-service'
import type { NextRequest } from 'next/server'

const USER = 'cmg1x8k2p0000v8l4h3b2a1z9'

jest.mock('@/auth', () => ({
  auth: async () => ({
    user: { id: 'cmg1x8k2p0000v8l4h3b2a1z9', name: 'Olive' },
  }),
}))
jest.mock('@/lib/ably', () => ({ publishMessageToChannel: async () => {} }))
jest.mock('@/server/ai/generate-group-label', () => ({}))
jest.mock('@ai-sdk/openai', () => ({ createOpenAI: () => jest.fn() }))
jest.mock('ai', () => ({ generateText: async () => ({ text: 'Good' }) }))
jest.mock('next/headers', () => ({
  cookies: async () => ({ get: () => {} }),
}))

const REQUEST = {
  json: async () => ({
    id: 'comment-1',
    cardId: 'card-1',
    actionItemId: 'action-1',
    content: 'Hello',
  }),
  nextUrl: { searchParams: new URLSearchParams({ cardId: 'card-1' }) },
} as unknown as NextRequest

const contextFor = (boardId: string) => ({
  params: Promise.resolve({
    boardId,
    cardId: 'card-1',
    actionItemId: 'action-1',
  }),
})

type Route = (req: NextRequest, context: never) => Promise<Response>
const call = async (route: Route, boardId = 'board-1') => {
  const response = await route(REQUEST, contextFor(boardId) as never)
  if (response.status === 403) throw new ForbiddenError()
}

const saveColumns = (settingsId = 'settings-1') =>
  saveBoardColumns([], [], settingsId, 'board-1')

const summarize = () =>
  generateSessionSummary(
    'board-1',
    [
      { content: 'Hello', column: 'GOOD', comments: [], actionItems: [] },
    ] as never,
    {},
    {} as never,
  )

const COLOR = '#f0fdf4'
const column = (id: string, label: string, darkTitleText = COLOR) =>
  ({
    id,
    index: 0,
    columnType: id,
    label,
    lightBg: COLOR,
    lightBorder: COLOR,
    lightTitleBg: COLOR,
    lightTitleText: COLOR,
    darkBg: COLOR,
    darkBorder: COLOR,
    darkTitleBg: COLOR,
    darkTitleText,
  }) as never

const QUAD_CHART_CHANGES: [string, () => Promise<unknown>][] = [
  [
    'put up a quad chart',
    () => canvasService.showQuadChart('board-1', USER, 'swot'),
  ],
  [
    'rename a quadrant',
    () =>
      canvasService.renameQuadrant('board-1', USER, {
        template: 'swot',
        quadrant: 0,
        name: 'Strong',
      }),
  ],
  [
    'turn quadrants into columns',
    () => canvasService.turnQuadrantsIntoColumns('board-1', USER),
  ],
]

// Everything that reads or changes what is on a board.
const OPERATIONS: [string, () => Promise<unknown>][] = [
  ['add a card', () => call(content.POST)],
  ['edit a card', () => call(cardEdit.PUT)],
  ['delete a card', () => call(cardDelete.DELETE)],
  ['mark a card discussed', () => call(cardDiscussed.POST)],
  ['upvote a card', () => call(cardUpvote.POST)],
  ['clear all cards', () => call(cards.DELETE)],
  ['clear completed cards', () => call(completedCards.DELETE)],
  ['read comments', () => call(comments.GET)],
  ['add a comment', () => call(comments.POST)],
  ['edit a comment', () => call(comments.PUT)],
  ['delete a comment', () => call(comments.DELETE)],
  ['add an action item', () => call(cardActionItems.POST)],
  ['edit an action item', () => call(cardActionItem.PUT)],
  ['complete an action item', () => call(actionItemDone.PUT)],
  ['delete an action item', () => call(actionItem.DELETE)],
  [
    'move a card',
    () => cardService.updateCardPosition({ cardId: 'card-1', position: 1 }),
  ],
  [
    'add a card to a group',
    () =>
      cardGroupService.joinCardGroup({
        boardId: 'board-1',
        cardId: 'card-1',
        cardGroupId: 'group-1',
      }),
  ],
  [
    'take a card out of a group',
    () =>
      cardGroupService.leaveCardGroup({
        boardId: 'board-1',
        cardId: 'card-1',
        fromGroupId: 'group-1',
      }),
  ],
  ['remove orphaned cards', () => cardService.deleteCardsByIds(['card-1'])],
  [
    'group two cards',
    () =>
      cardGroupService.groupCards({
        boardId: 'board-1',
        cardId: 'card-1',
        targetCardId: 'card-2',
        column: 'GOOD',
        position: 1,
      }),
  ],
  [
    'rename a group',
    () =>
      cardGroupService.editCardGroup({ cardGroupId: 'group-1', label: 'New' }),
  ],
  [
    'merge two groups',
    () =>
      cardGroupService.mergeCardGroups({
        boardId: 'board-1',
        sourceGroupId: 'group-1',
        targetGroupId: 'group-2',
      }),
  ],
  ['have AI name a group', () => cardGroupService.nameCardGroup('group-1')],
  [
    'remove orphaned groups',
    () => cardGroupService.deleteCardGroupsByIds(['group-1']),
  ],
  ['have AI summarize the board', summarize],
  ['change the columns', () => saveColumns()],
  [
    'add notes to a canvas',
    () =>
      canvasService.addNotes({
        boardId: 'board-1',
        creatorId: USER,
        creatorName: 'Olive',
        notes: [],
      }),
  ],
  [
    'move notes on a canvas',
    () => canvasService.movePlaces('board-1', USER, {}),
  ],
  ['switch the view', () => canvasService.switchView('board-1', USER, false)],
  [
    'turn groups into columns',
    () => canvasService.turnIntoColumns('board-1', USER),
  ],
  ...QUAD_CHART_CHANGES,
]

const ROLE_CHANGES: [string, () => Promise<unknown>, BoardRole][] = [
  ['clear all cards', () => call(cards.DELETE), BoardRole.ADMIN],
  ['change the columns', () => saveColumns(), BoardRole.FACILITATOR],
  ['have AI summarize the board', summarize, BoardRole.FACILITATOR],
  [
    'switch the view',
    () => canvasService.switchView('board-1', USER, false),
    BoardRole.FACILITATOR,
  ],
  [
    'turn groups into columns',
    () => canvasService.turnIntoColumns('board-1', USER),
    BoardRole.FACILITATOR,
  ],
  ...QUAD_CHART_CHANGES.map(
    ([name, change]): [string, () => Promise<unknown>, BoardRole] => [
      name,
      change,
      BoardRole.FACILITATOR,
    ],
  ),
  [
    'clear completed cards',
    () => call(completedCards.DELETE),
    BoardRole.FACILITATOR,
  ],
]

const boardIs = ({
  role,
  isPrivate = true,
  isClaimed = true,
  isAiSummaryEnabled = true,
  assignedToId,
}: {
  role?: BoardRole
  isPrivate?: boolean
  isClaimed?: boolean
  isAiSummaryEnabled?: boolean
  assignedToId?: string
}) => {
  const retroSession = {
    id: 'board-1',
    settings: {
      id: 'settings-1',
      isPrivate,
      privateOpenAccess: false,
      isAiSummaryEnabled,
      ownerId: isClaimed ? 'owner' : undefined,
      members: role ? [{ role, user: { id: USER } }] : [],
    },
  }
  const row = {
    retroSession,
    card: { retroSession },
    assignedToId,
    _count: { cards: 2 },
  }
  prismaMock.retroSession.findUnique.mockResolvedValue(retroSession as never)
  prismaMock.card.findMany.mockResolvedValue([row] as never)
  prismaMock.cardGroup.findMany.mockResolvedValue([row] as never)
  prismaMock.comment.findMany.mockResolvedValue([row] as never)
  prismaMock.actionItem.findUnique.mockResolvedValue(row as never)
  prismaMock.boardColumn.findMany.mockResolvedValue([])
  // For what is part of the canvas.
  prismaMock.boardMember.findFirst.mockResolvedValue({
    user: { paymentTier: PaymentTier.SUPPORTER },
  } as never)

  prismaMock.card.update.mockResolvedValue({} as never)
  prismaMock.card.delete.mockResolvedValue({} as never)
  prismaMock.card.deleteMany.mockResolvedValue({ count: 1 })
  prismaMock.actionItem.update.mockResolvedValue({} as never)
}

const changes = () =>
  [
    prismaMock.$transaction,
    ...[
      prismaMock.card,
      prismaMock.cardGroup,
      prismaMock.comment,
      prismaMock.actionItem,
      prismaMock.boardColumn,
    ].flatMap(model => [
      model.create,
      model.createMany,
      model.update,
      model.updateMany,
      model.delete,
      model.deleteMany,
    ]),
  ].reduce((count, change) => count + change.mock.calls.length, 0)

describe('board access', () => {
  it.each(OPERATIONS)(
    'someone who cannot open the board cannot %s',
    async (_, operation) => {
      boardIs({ role: undefined })

      await expect(operation()).rejects.toThrow(ForbiddenError)
      expect(changes()).toBe(0)
    },
  )

  it.each(OPERATIONS)('the owner is not refused: %s', async (_, operation) => {
    boardIs({ role: BoardRole.OWNER })

    // The mocked rows are partial, so some fail later on for other reasons.
    const error = await operation().catch((error_: unknown) => error_)

    expect(error).not.toBeInstanceOf(ForbiddenError)
  })

  it.each(ROLE_CHANGES)(
    'only some members can %s',
    async (_, operation, minimumRole) => {
      const lowerRole =
        minimumRole === BoardRole.ADMIN
          ? BoardRole.FACILITATOR
          : BoardRole.MEMBER

      boardIs({ role: lowerRole })
      await expect(operation()).rejects.toThrow(ForbiddenError)
      expect(changes()).toBe(0)

      boardIs({ role: minimumRole })
      await expect(operation()).resolves.not.toThrow()
    },
  )

  // Next.js has decoded it by now, and twice would make it `50P split`.
  it('looks for a board by its name as it is', async () => {
    boardIs({ role: BoardRole.OWNER })

    await call(completedCards.DELETE, '50%50 split')

    const [board, cards, groups] = [
      prismaMock.retroSession.findUnique,
      prismaMock.card.deleteMany,
      prismaMock.cardGroup.findMany,
    ].map(query => query.mock.lastCall?.[0]?.where)
    expect(board).toEqual({ id: '50%50 split' })
    expect(cards).toMatchObject({ retroSessionId: '50%50 split' })
    expect(groups).toEqual({ retroSessionId: '50%50 split' })
  })

  it('anyone can clear completed cards until the board is claimed', async () => {
    boardIs({ isPrivate: false, isClaimed: false })

    await call(completedCards.DELETE)

    expect(prismaMock.card.deleteMany).toHaveBeenCalled()
  })

  it('only has AI summarize a board that turned that on', async () => {
    boardIs({ role: BoardRole.OWNER })
    await expect(summarize()).resolves.toBe('Good')

    boardIs({ role: BoardRole.OWNER, isAiSummaryEnabled: false })
    await expect(summarize()).rejects.toThrow(ForbiddenError)
  })

  it("cannot change another board's columns through one's own", async () => {
    boardIs({ role: BoardRole.OWNER })

    await expect(saveColumns('settings-2')).rejects.toThrow(ForbiddenError)
    expect(changes()).toBe(0)
  })

  it("only touches the board's own columns, using the caller's own role", async () => {
    boardIs({ role: BoardRole.OWNER })
    await saveBoardColumns(
      [column('kept', 'New')],
      [column('kept', 'Old'), column('removed', 'Old')],
      'settings-1',
      'board-1',
    )

    const own = {
      where: expect.objectContaining({ boardSettingsId: 'settings-1' }),
    }
    expect(prismaMock.boardColumn.update).toHaveBeenCalledWith(
      expect.objectContaining(own),
    )
    expect(prismaMock.boardColumn.deleteMany).toHaveBeenCalledWith(own)
    expect(
      prismaMock.retroSession.findUnique.mock.lastCall?.[0].select,
    ).toEqual(
      expect.objectContaining({
        settings: {
          select: expect.objectContaining({
            members: expect.objectContaining({ where: { userId: USER } }),
          }),
        },
      }),
    )
  })

  it('only saves column colors that are colors', async () => {
    boardIs({ role: BoardRole.OWNER })

    await expect(
      saveBoardColumns(
        [column('kept', 'New', `${COLOR};color:red`)],
        [],
        'settings-1',
        'board-1',
      ),
    ).rejects.toThrow(ForbiddenError)
    expect(changes()).toBe(0)
  })

  it("cannot rename a board with another board's settings", async () => {
    await boardRepository.updateBoardName('board-1', 'settings-2', 'New')

    expect(prismaMock.retroSession.update.mock.lastCall?.[0].where).toEqual({
      id: 'board-1',
      settings: { id: 'settings-2' },
    })
  })

  it.each([
    ['cards', cardService.deleteCardsByIds],
    ['groups', cardGroupService.deleteCardGroupsByIds],
  ])('refuses to delete %s without a list of ids', async (_, deleteByIds) => {
    boardIs({ role: BoardRole.OWNER })

    for (const ids of [undefined, { length: 1 }]) {
      await expect(deleteByIds(ids as never)).rejects.toThrow(ForbiddenError)
    }
    expect(changes()).toBe(0)
  })

  it('only the author can edit or delete a card', async () => {
    boardIs({ role: BoardRole.MEMBER })

    await call(cardEdit.PUT)
    await call(cardDelete.DELETE)

    const where = { id: 'card-1', creatorId: USER }
    expect(prismaMock.card.update.mock.lastCall?.[0].where).toEqual(where)
    expect(prismaMock.card.delete.mock.lastCall?.[0].where).toEqual(where)
  })

  it('people can complete what is assigned to them without access to the board', async () => {
    boardIs({ role: undefined, assignedToId: USER })

    await call(actionItemDone.PUT)
    expect(prismaMock.actionItem.update).toHaveBeenCalled()

    await expect(call(actionItem.DELETE)).rejects.toThrow(ForbiddenError)
    expect(prismaMock.actionItem.delete).not.toHaveBeenCalled()

    boardIs({ role: undefined, assignedToId: 'someone-else' })
    await expect(call(actionItemDone.PUT)).rejects.toThrow(ForbiddenError)
  })
})
