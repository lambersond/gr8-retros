import { createContext, use, useSyncExternalStore } from 'react'
import { act, fireEvent, render, within } from '@testing-library/react'
import {
  DICE_SESSION_KEY,
  FACILITATOR_RETRY_MS,
  STALE_SESSION_MS,
  WINNER_END_MAX_AGE_MS,
} from '../constants'
import { useFacilitatorDiceActions } from '../hooks'
import { writeNewSession } from '../live-session'
import { FacilitatorDiceProvider } from '../provider'
import {
  FakeLiveObjectsServer,
  type FakeLiveObjectsClient,
} from '@/mocks/fake-live-objects'
import { reportIssue } from '@/utils/telemetry'
import type { DiceSession, DiceSessionSeed, ParticipantEntry } from '../types'
import type { DiceColorPickerModalProps } from '@/components/modals/dice-color-picker-modal/types'
import type { LivePath } from '@/types/live-objects'

/*
 * Several people on one board, each with their own client of a fake Ably
 * LiveObjects server. Writes reach everyone only when the server delivers
 * them, so rolls made "at the same time" race like they do for real.
 */

jest.mock('@/utils/live-objects', () => ({
  createLiveMap: (entries?: Record<string, unknown>) =>
    jest.requireActual('@/mocks/fake-live-objects').fakeCreateLiveMap(entries),
}))
jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))
jest.mock('ably/react', () => ({
  useAbly: () => mockCurrentClient().fake.ably,
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board' }))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: mockCurrentClient().id, email: '' } }),
}))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => mockCurrentClient().modals,
}))
jest.mock('@/hooks/dice', () => ({
  useDice: () => ({ roll: mockCurrentClient().animate }),
}))
jest.mock('@/providers/viewing-members', () => ({
  useViewingMembers: () => ({ viewingMembers: mockUsePresence() }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardMembers: () => mockNoBoardMembers,
  useBoardSettings: () => ({ isClaimed: true }),
  useBoardPermissions: () => ({
    user: { hasFacilitator: mockCurrentClient().isManager },
  }),
}))
jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsActions: (select: (actions: object) => unknown) =>
    select({ updateBoardControls: mockCurrentClient().updateBoardControls }),
}))
jest.mock('../roll-die', () => ({ rollFacilitatorDie: () => mockNextRoll() }))

const mockNoBoardMembers: never[] = []
const mockRolls: number[] = []
function mockNextRoll() {
  const result = mockRolls.shift() ?? 1
  return { result, notation: `1d20@${result}` }
}

const presence = {
  members: {} as Record<string, object>,
  listeners: new Set<() => void>(),
}
function mockUsePresence() {
  return useSyncExternalStore(
    listener => {
      presence.listeners.add(listener)
      return () => presence.listeners.delete(listener)
    },
    () => presence.members,
  )
}
/** Observers are on the board but not eligible to roll (viewers). */
function setPresence(ids: string[], observers: string[] = []) {
  presence.members = Object.fromEntries(
    ids.map(id => [
      id,
      {
        name: id.toUpperCase(),
        image: `${id}.png`,
        role: observers.includes(id) ? 'VIEWER' : 'MEMBER',
      },
    ]),
  )
  for (const listener of presence.listeners) listener()
}

function createTestClient(
  id: string,
  fake: Pick<FakeLiveObjectsClient, 'root' | 'ably'>,
  isManager = false,
) {
  const open: Record<string, unknown> = {}
  return {
    id,
    fake,
    isManager,
    open,
    modals: {
      openModal: jest.fn((modal: string, props: unknown) => {
        open[modal] = props
      }),
      closeModal: jest.fn((modal: string) => {
        delete open[modal]
      }),
    },
    animate: jest.fn(),
    updateBoardControls: jest.fn(),
    actions: undefined as
      ReturnType<typeof useFacilitatorDiceActions> | undefined,
  }
}

type TestClient = ReturnType<typeof createTestClient>

function refuseWrite(): never {
  throw new Error('Channel suspended')
}

/** A root whose channel is suspended: reads work, writes throw right away. */
function suspendedRoot(root: LivePath): LivePath {
  return {
    get: key => suspendedRoot(root.get(key)),
    compact: () => root.compact(),
    subscribe: listener => root.subscribe(listener),
    set: refuseWrite,
    remove: refuseWrite,
    batch: refuseWrite,
  }
}

const ablyServing = (root: LivePath) => ({
  channels: {
    get: () => ({
      whenState: async () => {},
      object: { get: async () => root },
    }),
  },
})

const ClientContext = createContext<TestClient | undefined>(undefined)
function mockCurrentClient() {
  const client = use(ClientContext)
  if (!client) throw new Error('Render inside a test client')
  return client
}

function Harness() {
  mockCurrentClient().actions = useFacilitatorDiceActions()
  return <></>
}

function renderClient(client: TestClient) {
  return render(
    <ClientContext value={client}>
      <FacilitatorDiceProvider>
        <Harness />
      </FacilitatorDiceProvider>
    </ClientContext>,
  )
}

/** Delivers every write, including those queued in reaction to others. */
async function settle(server: FakeLiveObjectsServer) {
  do {
    await act(async () => {
      server.flush()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
  } while (server.pending > 0)
}

async function setup(
  ids = ['ann', 'bob'],
  managers = ['ann'],
  observers: string[] = [],
) {
  const server = new FakeLiveObjectsServer()
  act(() => setPresence(ids, observers))
  const connections = Object.fromEntries(ids.map(id => [id, server.connect()]))
  const clients = Object.fromEntries(
    ids.map(id => [
      id,
      createTestClient(id, connections[id], managers.includes(id)),
    ]),
  )
  const views = Object.fromEntries(
    ids.map(id => [id, renderClient(clients[id])]),
  )
  const logs = Object.fromEntries(
    ids.map(id => [id, within(views[id].container)]),
  )
  await settle(server)
  return { server, clients, logs, views, connections }
}

/** Writes a roll straight to the board, as another (unrendered) client. */
async function seedRoll(server: FakeLiveObjectsServer, seed: DiceSessionSeed) {
  const { root } = server.connect()
  act(() => {
    writeNewSession(root, seed)
  })
  await settle(server)
  return root
}

const entryOf = (
  id: string,
  entry: Omit<ParticipantEntry, 'name' | 'image' | 'round'>,
): ParticipantEntry => ({
  name: id.toUpperCase(),
  image: `${id}.png`,
  round: 1,
  ...entry,
})

const sessionOf = (client: TestClient) =>
  client.fake.root.get(DICE_SESSION_KEY).compact() as DiceSession

const pickerOf = (client: TestClient) =>
  client.open.DiceColorPickerModal as DiceColorPickerModalProps | undefined

/** Answers the open dice picker the way the modal does: close, then act. */
function answer(
  client: TestClient,
  respond: (picker: DiceColorPickerModalProps) => void,
) {
  const picker = pickerOf(client)
  if (!picker) throw new Error(`${client.id} has no dice picker open`)
  act(() => {
    client.modals.closeModal('DiceColorPickerModal')
    respond(picker)
  })
}

async function startRoll(server: FakeLiveObjectsServer, manager: TestClient) {
  act(() => {
    manager.actions?.startRoll()
  })
  await settle(server)
}

describe('facilitator roll across clients', () => {
  beforeEach(() => {
    mockRolls.length = 0
  })

  it('records rolls made within one round trip and finalizes once', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    expect(pickerOf(clients.ann)).toBeDefined()
    expect(pickerOf(clients.bob)).toBeDefined()

    mockRolls.push(12, 17)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    answer(clients.bob, picker => picker.onRoll('#00f'))
    expect(server.pending).toBe(2)
    await settle(server)

    expect(sessionOf(clients.bob)).toMatchObject({
      winnerId: 'bob',
      endedAt: expect.any(Number),
      participants: {
        ann: { status: 'rolled', result: 12, color: '#f00' },
        bob: { status: 'rolled', result: 17, color: '#00f' },
      },
    })
    // Only the finalizer (the initiator, ann) chooses the facilitator.
    expect(clients.ann.updateBoardControls).toHaveBeenCalledTimes(1)
    expect(clients.ann.updateBoardControls).toHaveBeenCalledWith({
      chosenFacilitatorId: 'bob',
    })
    expect(clients.bob.updateBoardControls).not.toHaveBeenCalled()
    // Everyone animates each roll once, with the roller's die.
    expect(clients.ann.animate.mock.calls).toEqual([
      ['1d20@12', { themeColor: '#f00' }],
      ['1d20@17', { themeColor: '#00f' }],
    ])
    expect(clients.bob.animate).toHaveBeenCalledWith('1d20@12', {
      themeColor: '#f00',
    })
    expect(logs.bob.getByText('BOB is the facilitator!')).toBeInTheDocument()
  })

  it('re-prompts a participant who refreshes mid-roll, without replaying rolls', async () => {
    const { server, clients } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(12)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)

    const refreshed = createTestClient('bob', server.connect())
    renderClient(refreshed)
    await settle(server)

    expect(pickerOf(refreshed)).toBeDefined()
    expect(sessionOf(refreshed).participants.bob.status).toBe('prompted')
    expect(refreshed.animate).not.toHaveBeenCalled()
  })

  it('converges on one roll when two managers start at once', async () => {
    const { server, clients } = await setup(['ann', 'bob'], ['ann', 'bob'])
    act(() => {
      clients.ann.actions?.startRoll()
      clients.bob.actions?.startRoll()
    })
    // Everyone sees ann's roll first and starts answering it...
    await act(async () => server.flushOne())
    await settle(server)

    // ...then bob's replaces it, everywhere, and everyone is asked again.
    const roll = sessionOf(clients.ann)
    expect(sessionOf(clients.bob)).toEqual(roll)
    expect(roll.initiatorId).toBe('bob')
    expect(roll.participants.ann.status).toBe('prompted')

    mockRolls.push(8)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)
    expect(sessionOf(clients.bob).participants.ann.result).toBe(8)
  })

  it('treats End Roll as final: a later roll is late and changes nothing', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(5)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)

    expect(logs.bob.queryByRole('button', { name: 'End Roll' })).toBeNull()
    fireEvent.click(logs.ann.getByRole('button', { name: 'End Roll' }))
    await settle(server)

    expect(sessionOf(clients.bob)).toMatchObject({ winnerId: 'ann' })
    expect(clients.ann.updateBoardControls).toHaveBeenCalledWith({
      chosenFacilitatorId: 'ann',
    })
    expect(reportIssue).toHaveBeenCalledWith('dice_ended_early', {
      pending: 1,
    })

    mockRolls.push(20)
    answer(clients.bob, picker => picker.onRoll('#00f'))
    await settle(server)

    expect(sessionOf(clients.ann)).toMatchObject({
      winnerId: 'ann',
      participants: { bob: { status: 'rolled', result: 20 } },
    })
    expect(clients.ann.updateBoardControls).toHaveBeenCalledTimes(1)
    expect(clients.bob.updateBoardControls).not.toHaveBeenCalled()
    expect(logs.ann.getByText('late')).toBeInTheDocument()
  })

  it('sends a tie at the top to a roll-off between the tied', async () => {
    const { server, clients } = await setup(['ann', 'bob', 'cat'])
    await startRoll(server, clients.ann)
    mockRolls.push(12, 12, 3)
    for (const id of ['ann', 'bob', 'cat']) {
      answer(clients[id], picker => picker.onRoll('#f00'))
    }
    await settle(server)

    expect(sessionOf(clients.cat)).toMatchObject({
      round: 2,
      participants: {
        ann: { round: 2, status: 'prompted', history: [12] },
        bob: { round: 2, status: 'prompted', history: [12] },
        cat: { round: 1, result: 3 },
      },
    })
    expect(pickerOf(clients.cat)).toBeUndefined()

    mockRolls.push(4, 9)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    answer(clients.bob, picker => picker.onRoll('#00f'))
    await settle(server)

    expect(sessionOf(clients.cat).winnerId).toBe('bob')
    expect(clients.ann.updateBoardControls).toHaveBeenCalledWith({
      chosenFacilitatorId: 'bob',
    })
  })

  it('lets a dismissed participant reopen their picker, and a skip resolve them', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(6)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    answer(clients.bob, picker => picker.onDismiss())
    await settle(server)

    expect(reportIssue).toHaveBeenCalledWith('dice_dismissed')
    expect(logs.ann.getByText('Dismissed')).toBeInTheDocument()
    expect(sessionOf(clients.ann).endedAt).toBeUndefined()

    fireEvent.click(logs.bob.getByRole('button', { name: 'Roll my die' }))
    await settle(server)
    expect(sessionOf(clients.ann).participants.bob.status).toBe('prompted')

    answer(clients.bob, picker => picker.onSkip())
    await settle(server)

    expect(reportIssue).toHaveBeenCalledWith('dice_skipped')
    expect(sessionOf(clients.bob)).toMatchObject({
      winnerId: 'ann',
      participants: { bob: { status: 'dnr' } },
    })
  })

  it('keeps the log, and Roll my die, for a participant holding up the round', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(6)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    answer(clients.bob, picker => picker.onDismiss())
    await settle(server)

    const close = { name: 'Close the facilitator roll' }
    expect(logs.bob.queryByRole('button', close)).toBeNull()
    expect(
      logs.bob.getByRole('button', { name: 'Roll my die' }),
    ).toBeInTheDocument()
    // ann, who isn't holding anything up, can still close hers.
    fireEvent.click(logs.ann.getByRole('button', close))
    expect(logs.ann.queryByText('Facilitator Roll')).toBeNull()
  })

  it('offers a retry when a roll is refused twice, keeping the result', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    server.failNextWrite()
    server.failNextWrite()
    mockRolls.push(15)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)

    expect(reportIssue).toHaveBeenCalledWith('dice_write_failed', {
      write: 'rolled',
    })
    expect(sessionOf(clients.bob).participants.ann.status).toBe('prompted')

    fireEvent.click(
      logs.ann.getByRole('button', { name: 'Roll not delivered — Retry' }),
    )
    await settle(server)

    expect(sessionOf(clients.bob).participants.ann).toMatchObject({
      status: 'rolled',
      result: 15,
    })
    expect(logs.ann.queryByText(/not delivered/)).toBeNull()
  })

  it('ends a round everybody skipped, so a later roll never overrules a pick by hand', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    answer(clients.bob, picker => picker.onSkip())
    await settle(server)
    // bob reopens his picker while ann is still choosing...
    fireEvent.click(logs.bob.getByRole('button', { name: 'Roll my die' }))
    await settle(server)
    // ...then ann skips too: nobody rolled, so the roll ends without a winner.
    answer(clients.ann, picker => picker.onSkip())
    await settle(server)

    expect(sessionOf(clients.bob).endedAt).toEqual(expect.any(Number))
    expect(sessionOf(clients.bob).winnerId).toBeUndefined()
    expect(
      logs.bob.getByText('Nobody rolled. Choose a facilitator.'),
    ).toBeInTheDocument()
    expect(logs.bob.queryByRole('button', { name: 'Roll my die' })).toBeNull()

    // A manager picks ann by hand (what Choose Facilitator does): the log
    // shows the pick in place of "Nobody rolled"...
    act(() => {
      clients.ann.actions?.pickFacilitator('ann')
    })
    await settle(server)
    const picked = 'ANN was chosen as facilitator.'
    expect(logs.bob.getByText(picked)).toBeInTheDocument()
    // ...and bob rolling in the picker he still has open changes nothing.
    mockRolls.push(3)
    answer(clients.bob, picker => picker.onRoll('#00f'))
    await settle(server)

    expect(sessionOf(clients.ann)).toMatchObject({
      winnerId: 'ann',
      pickedByHand: true,
      participants: { bob: { status: 'rolled', result: 3, late: true } },
    })
    expect(logs.bob.getByText(picked)).toBeInTheDocument()
    expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
    expect(clients.bob.updateBoardControls).not.toHaveBeenCalled()
  })

  it('records a pick by hand of someone who never rolled, and nothing overrules it', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(12, 20)
    answer(clients.bob, picker => picker.onRoll('#00f'))
    await settle(server)

    // cat arrives after the start, and a manager picks her by hand.
    act(() => setPresence(['ann', 'bob', 'cat']))
    act(() => {
      clients.ann.actions?.pickFacilitator('cat')
    })
    await settle(server)
    expect(sessionOf(clients.bob)).toMatchObject({
      endedAt: expect.any(Number),
      winnerId: 'cat',
      winnerName: 'CAT',
    })
    expect(
      logs.bob.getByText('CAT was chosen as facilitator.'),
    ).toBeInTheDocument()

    // ann, the finalizer, rolls the top score late: the pick stands.
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)

    expect(sessionOf(clients.bob).winnerId).toBe('cat')
    expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
  })

  it('does not finalize a roll this client is ending while a deciding roll is on its way', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(5, 17)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)

    // bob's winning roll is on its way when ann ends the roll, leading.
    answer(clients.bob, picker => picker.onRoll('#00f'))
    fireEvent.click(logs.ann.getByRole('button', { name: 'End Roll' }))
    await act(async () => server.flushOne())
    await settle(server)

    expect(sessionOf(clients.bob).winnerId).toBe('ann')
    expect(clients.ann.updateBoardControls.mock.calls).toEqual([
      [{ chosenFacilitatorId: 'ann' }],
    ])
  })

  it('finalizes the roll after all once its End Roll is refused twice', async () => {
    const { server, clients, logs } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(5, 17)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)

    server.failNextWrite()
    server.failNextWrite()
    fireEvent.click(logs.ann.getByRole('button', { name: 'End Roll' }))
    await settle(server)
    expect(reportIssue).toHaveBeenCalledWith('dice_write_failed', {
      write: 'end',
    })

    // The roll never ended, so bob's roll decides it as usual.
    answer(clients.bob, picker => picker.onRoll('#00f'))
    await settle(server)

    expect(sessionOf(clients.bob)).toMatchObject({
      winnerId: 'bob',
      endedAt: expect.any(Number),
    })
    expect(clients.ann.updateBoardControls.mock.calls).toEqual([
      [{ chosenFacilitatorId: 'bob' }],
    ])
  })

  describe('an end Ably applies though its promise rejects (lost ACK)', () => {
    it("still makes the finalizer's winner the facilitator", async () => {
      const { server, clients, connections } = await setup()
      await startRoll(server, clients.ann)
      mockRolls.push(5, 17)
      answer(clients.ann, picker => picker.onRoll('#f00'))
      answer(clients.bob, picker => picker.onRoll('#00f'))
      // The rolls land and ann, the finalizer, sends bob's win...
      await act(async () => server.flush())
      expect(server.pending).toBe(1)

      // ...which is applied, but ann loses the ACK and then her connection.
      server.applyButRejectNext()
      await settle(server)
      expect(reportIssue).toHaveBeenCalledWith('dice_write_failed', {
        write: 'winner',
      })
      expect(sessionOf(clients.bob).winnerId).toBe('bob')

      act(() => server.reconnect(connections.ann))
      await settle(server)

      expect(clients.ann.updateBoardControls.mock.calls).toEqual([
        [{ chosenFacilitatorId: 'bob' }],
      ])
      expect(clients.bob.updateBoardControls).not.toHaveBeenCalled()
    })

    it('leaves the facilitator alone when the connection comes back too late', async () => {
      const { server, clients, connections } = await setup()
      await startRoll(server, clients.ann)
      mockRolls.push(5, 17)
      answer(clients.ann, picker => picker.onRoll('#f00'))
      answer(clients.bob, picker => picker.onRoll('#00f'))
      await act(async () => server.flush())
      server.applyButRejectNext()
      await settle(server)

      // Ann's connection only comes back after Ably's 2-minute state TTL.
      const resumedAt = Date.now() + WINNER_END_MAX_AGE_MS + 1
      const clock = jest.spyOn(Date, 'now').mockReturnValue(resumedAt)
      try {
        act(() => server.reconnect(connections.ann))
        await settle(server)
      } finally {
        clock.mockRestore()
      }

      expect(sessionOf(clients.ann).winnerId).toBe('bob')
      expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
      expect(reportIssue).toHaveBeenCalledWith('dice_winner_end_expired')
    })

    it("still makes End Roll's leader the facilitator", async () => {
      const { server, clients, logs, connections } = await setup()
      await startRoll(server, clients.ann)
      mockRolls.push(5)
      answer(clients.ann, picker => picker.onRoll('#f00'))
      await settle(server)

      server.applyButRejectNext()
      fireEvent.click(logs.ann.getByRole('button', { name: 'End Roll' }))
      await settle(server)
      expect(sessionOf(clients.bob).winnerId).toBe('ann')

      act(() => server.reconnect(connections.ann))
      await settle(server)

      expect(clients.ann.updateBoardControls.mock.calls).toEqual([
        [{ chosenFacilitatorId: 'ann' }],
      ])
    })

    it('never overrules a pick by hand made meanwhile', async () => {
      const { server, clients, connections } = await setup(
        ['ann', 'bob'],
        ['ann', 'bob'],
      )
      await startRoll(server, clients.ann)
      mockRolls.push(5, 17)
      answer(clients.ann, picker => picker.onRoll('#f00'))
      answer(clients.bob, picker => picker.onRoll('#00f'))
      await act(async () => server.flush())
      server.applyButRejectNext()
      await settle(server)

      // While ann is away, bob, a manager, picks ann by hand.
      act(() => {
        clients.bob.actions?.pickFacilitator('ann')
      })
      await settle(server)
      act(() => server.reconnect(connections.ann))
      await settle(server)

      expect(sessionOf(clients.ann)).toMatchObject({
        winnerId: 'ann',
        pickedByHand: true,
      })
      expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
    })
  })

  it('retries a refused choice of the winner once, after a short wait', async () => {
    const { server, clients } = await setup()
    clients.ann.updateBoardControls.mockRejectedValue(new Error('Refused'))
    await startRoll(server, clients.ann)
    mockRolls.push(5, 17)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    answer(clients.bob, picker => picker.onRoll('#00f'))
    await settle(server)
    expect(clients.ann.updateBoardControls).toHaveBeenCalledTimes(1)

    await act(
      () => new Promise(resolve => setTimeout(resolve, FACILITATOR_RETRY_MS)),
    )

    expect(clients.ann.updateBoardControls).toHaveBeenCalledTimes(2)
    expect(reportIssue).toHaveBeenCalledWith('dice_write_failed', {
      write: 'facilitator',
    })
  })

  it('lets a pick by hand end a decided roll before its winner is written', async () => {
    const { server, clients } = await setup()
    await startRoll(server, clients.ann)
    mockRolls.push(5, 17)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    answer(clients.bob, picker => picker.onRoll('#00f'))
    // The rolls land, and ann (the finalizer) sends bob's win...
    await act(async () => server.flush())
    expect(server.pending).toBe(1)

    // ...as a manager picks ann by hand (what Choose Facilitator does).
    act(() => {
      clients.ann.actions?.pickFacilitator('ann')
    })
    await settle(server)

    expect(sessionOf(clients.bob)).toMatchObject({
      winnerId: 'ann',
      endedAt: expect.any(Number),
    })
    expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
  })

  it('leaves a roll that was already stale on arrival alone', async () => {
    const { server, clients } = await setup()
    const longAgo = Date.now() - STALE_SESSION_MS - 1
    const writer = await seedRoll(server, {
      fields: {
        sessionId: 'old',
        initiatorId: 'ann',
        startedAt: longAgo,
        roundStartedAt: longAgo,
        round: 1,
      },
      participants: {
        ann: entryOf('ann', { status: 'rolled', result: 12 }),
        bob: entryOf('bob', { status: 'pending' }),
      },
    })

    expect(pickerOf(clients.bob)).toBeUndefined()
    expect(sessionOf(clients.ann).participants.bob.status).toBe('pending')

    // An old tab of bob's skips: the round is decided, but nobody finalizes.
    act(() => {
      writer
        .get(DICE_SESSION_KEY)
        .get('participants')
        .set('bob', entryOf('bob', { status: 'dnr' }))
    })
    await settle(server)

    expect(sessionOf(clients.ann).endedAt).toBeUndefined()
    expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
    expect(clients.bob.updateBoardControls).not.toHaveBeenCalled()
  })

  it('shows timings and lagging to managers only', async () => {
    const { server, logs } = await setup(['ann', 'bob', 'cat'])
    const aWhileAgo = Date.now() - 30_000
    await seedRoll(server, {
      fields: {
        sessionId: 'slow',
        initiatorId: 'ann',
        startedAt: aWhileAgo,
        roundStartedAt: aWhileAgo,
        round: 1,
      },
      participants: {
        ann: entryOf('ann', { status: 'rolled', result: 12 }),
        bob: entryOf('bob', { status: 'rolled', result: 4 }),
        cat: entryOf('cat', { status: 'prompted', promptedAt: aWhileAgo }),
      },
    })

    expect(logs.ann.getByText(/^lagging · \d+s$/)).toBeInTheDocument()
    expect(logs.bob.getByText('Choosing…')).toBeInTheDocument()
    expect(logs.bob.queryByText(/lagging/)).toBeNull()
    expect(logs.bob.queryByText(/\d+s$/)).toBeNull()
  })

  it('hands finalizing to the lowest present id once the initiator leaves', async () => {
    const { server, clients, views } = await setup(['ann', 'bob', 'cat'])
    await startRoll(server, clients.ann)
    mockRolls.push(5, 9, 3)
    answer(clients.ann, picker => picker.onRoll('#f00'))
    await settle(server)

    views.ann.unmount()
    act(() => setPresence(['bob', 'cat']))
    answer(clients.bob, picker => picker.onRoll('#00f'))
    answer(clients.cat, picker => picker.onRoll('#0f0'))
    await settle(server)

    expect(sessionOf(clients.cat).winnerId).toBe('bob')
    expect(clients.bob.updateBoardControls.mock.calls).toEqual([
      [{ chosenFacilitatorId: 'bob' }],
    ])
    expect(clients.cat.updateBoardControls).not.toHaveBeenCalled()
    expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
  })

  it('offers a retry when a suspended channel throws on every write', async () => {
    const { server, clients } = await setup()
    await startRoll(server, clients.ann)
    const { root } = server.connect()
    const suspended = createTestClient('bob', {
      root,
      ably: ablyServing(suspendedRoot(root)),
    })
    const log = within(renderClient(suspended).container)
    await settle(server)

    mockRolls.push(11)
    answer(suspended, picker => picker.onRoll('#0f0'))
    await settle(server)

    expect(reportIssue).toHaveBeenCalledWith('dice_write_failed', {
      write: 'rolled',
    })
    expect(
      log.getByRole('button', { name: 'Roll not delivered — Retry' }),
    ).toBeInTheDocument()
    expect(sessionOf(clients.ann).participants.bob.status).toBe('prompted')
  })

  it('drops "not delivered" once a roll Ably applied after all shows up', async () => {
    const { server, clients, logs, connections } = await setup()
    await startRoll(server, clients.ann)

    // bob's roll is applied, but he loses the ACK and then his connection.
    server.applyButRejectNext()
    mockRolls.push(11)
    answer(clients.bob, picker => picker.onRoll('#0f0'))
    await settle(server)
    expect(sessionOf(clients.ann).participants.bob.result).toBe(11)
    expect(
      logs.bob.getByRole('button', { name: 'Roll not delivered — Retry' }),
    ).toBeInTheDocument()

    act(() => server.reconnect(connections.bob))
    await settle(server)

    expect(logs.bob.queryByText(/not delivered/)).toBeNull()
  })

  describe('a retried write never overwrites newer state', () => {
    it("drops a refused 'prompted' once a later roll is on its way", async () => {
      // ann runs the roll without rolling, so only bob's writes queue.
      const { server, clients, logs } = await setup(
        ['ann', 'bob'],
        ['ann'],
        ['ann'],
      )
      act(() => {
        clients.ann.actions?.startRoll()
      })
      // The roll lands and bob's 'prompted' is queued; he rolls before it lands.
      await act(async () => server.flushOne())
      mockRolls.push(17)
      answer(clients.bob, picker => picker.onRoll('#00f'))
      expect(server.pending).toBe(2)

      // 'prompted' is refused (and retried) before the roll lands.
      server.failNextWrite()
      await act(async () => server.flushOne())
      await settle(server)

      expect(sessionOf(clients.ann)).toMatchObject({
        winnerId: 'bob',
        participants: { bob: { status: 'rolled', result: 17 } },
      })
      expect(logs.ann.queryByText('Choosing…')).toBeNull()
    })

    it('does not let Retry overwrite a roll made in another tab', async () => {
      const { server, clients, logs } = await setup()
      await startRoll(server, clients.ann)
      const otherTab = createTestClient('bob', server.connect())
      renderClient(otherTab)
      await settle(server)

      server.failNextWrite()
      server.failNextWrite()
      mockRolls.push(15, 9)
      answer(clients.bob, picker => picker.onRoll('#f00'))
      await settle(server)
      answer(otherTab, picker => picker.onRoll('#00f'))
      await settle(server)

      fireEvent.click(
        logs.bob.getByRole('button', { name: 'Roll not delivered — Retry' }),
      )
      await settle(server)

      expect(sessionOf(clients.ann).participants.bob).toMatchObject({
        status: 'rolled',
        result: 9,
      })
      expect(logs.bob.queryByText(/not delivered/)).toBeNull()
    })

    it("drops the finalizer's refused write once the roll restarted", async () => {
      const { server, clients } = await setup(['ann', 'bob'], ['ann', 'bob'])
      await startRoll(server, clients.ann)
      mockRolls.push(5, 17)
      answer(clients.ann, picker => picker.onRoll('#f00'))
      answer(clients.bob, picker => picker.onRoll('#00f'))
      // The rolls land and ann, the finalizer, queues bob's win.
      await act(async () => server.flush())
      expect(server.pending).toBe(1)

      server.failNextWrite()
      act(() => {
        clients.bob.actions?.startRoll()
      })
      await settle(server)

      const restarted = sessionOf(clients.ann)
      expect(restarted.initiatorId).toBe('bob')
      expect(restarted.endedAt).toBeUndefined()
      expect(clients.ann.updateBoardControls).not.toHaveBeenCalled()
    })

    it('does not let a refused End Roll end a roll restarted since', async () => {
      const { server, clients, logs } = await setup(
        ['ann', 'bob'],
        ['ann', 'bob'],
      )
      await startRoll(server, clients.ann)

      server.failNextWrite()
      fireEvent.click(logs.ann.getByRole('button', { name: 'End Roll' }))
      act(() => {
        clients.bob.actions?.startRoll()
      })
      await settle(server)

      const restarted = sessionOf(clients.ann)
      expect(restarted.initiatorId).toBe('bob')
      expect(restarted.endedAt).toBeUndefined()
    })
  })
})
