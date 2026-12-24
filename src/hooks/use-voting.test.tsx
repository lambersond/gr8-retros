import { act, renderHook } from '@testing-library/react'
import { useVoting } from './use-voting'
import { VotingMode, VotingState } from '@/enums'
import { reportIssue } from '@/utils/telemetry'

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

type Props = Parameters<typeof useVoting>[0]

// The retry waits 300–800 ms.
const RETRY_WAIT_MS = { min: 300, max: 800 }

function setup(overrides: Partial<Props> = {}) {
  const props: Props = {
    state: VotingState.OPEN,
    roundId: 'round-1',
    mode: VotingMode.MULTI,
    limit: 3,
    submitted: undefined,
    isCounted: false,
    onSubmit: jest.fn(async () => true),
    ...overrides,
  }
  const view = renderHook((current: Props) => useVoting(current), {
    initialProps: props,
  })
  const pick = (...ids: string[]) => {
    for (const id of ids) act(() => view.result.current.addMyVote(id))
  }
  /** Starts casting; settle with `finish`, which waits out any retry. */
  const startCast = () => {
    let submitting!: Promise<void>
    act(() => {
      submitting = view.result.current.submitVotes()
    })
    return {
      finish: async () => {
        await act(() => jest.advanceTimersByTimeAsync(RETRY_WAIT_MS.max))
        await act(() => submitting)
      },
    }
  }
  return { ...view, props, pick, startCast }
}

describe('hooks/use-voting', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it.each([
    ['nothing is recorded', undefined, false, ['card-1']],
    ['an empty submission is recorded', [], true, []],
    ['a submission is recorded', ['card-2'], true, ['card-2']],
  ])(
    'reads whether the user voted from the shared state when %s',
    (_, submitted, hasVoted, votes) => {
      const { rerender, props, pick, result } = setup()
      pick('card-1')

      rerender({ ...props, submitted })

      expect(result.current.hasVoted).toBe(hasVoted)
      expect(result.current.canVote).toBe(!hasVoted)
      expect(result.current.votes).toEqual(votes)
    },
  )

  it.each([
    ['picks that were never cast', ['card-1', 'card-2'], {}, 2],
    [
      'a cast that came after the count',
      ['card-1'],
      { submitted: ['card-1'] },
      1,
    ],
    ['votes that were counted', ['card-1'], { isCounted: true }, 0],
    ['votes taken back in another tab', ['card-1'], { submitted: [] }, 0],
    ['no picks', [], {}, 0],
  ])(
    'tells how many picks the vote closed without: %s',
    (_, picked, atClose: Partial<Props>, uncounted) => {
      const { result, rerender, props, pick } = setup()
      pick(...picked)

      rerender({ ...props, state: VotingState.CLOSED, ...atClose })
      expect(result.current.uncountedPicks).toBe(uncounted)

      rerender({ ...props, state: VotingState.OPEN, roundId: 'round-2' })
      expect(result.current.uncountedPicks).toBe(0)
    },
  )

  it('blocks picks while the cast is on its way', async () => {
    const cast: { finish?: (recorded: boolean) => void } = {}
    const onSubmit = jest.fn(
      () => new Promise<boolean>(resolve => (cast.finish = resolve)),
    )
    const { result, pick } = setup({ onSubmit })
    pick('card-1')

    let submitting!: Promise<void>
    act(() => {
      submitting = result.current.submitVotes()
    })
    pick('card-2')

    expect(result.current.isSubmitting).toBe(true)
    expect(result.current.votes).toEqual(['card-1'])
    await act(async () => {
      cast.finish?.(true)
      await submitting
    })
    expect(result.current.isSubmitting).toBe(false)
    expect(onSubmit).toHaveBeenCalledWith(['card-1'], 'round-1')
  })

  // Math.random() picks the wait; 0 and 0.9999 pin it to either end.
  it.each([
    [RETRY_WAIT_MS.min, 0],
    [RETRY_WAIT_MS.max, 0.9999],
  ])(
    'retries a rejected cast once, %i ms later when the jitter draws %p',
    async (waitMs, random) => {
      jest.spyOn(Math, 'random').mockReturnValue(random)
      const onSubmit = jest
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(true)
      const { result, pick, startCast } = setup({ onSubmit })
      pick('card-1', 'card-1')

      const casting = startCast()
      await act(() => jest.advanceTimersByTimeAsync(waitMs - 1))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      await act(() => jest.advanceTimersByTimeAsync(1))
      expect(onSubmit).toHaveBeenCalledTimes(2)
      await casting.finish()

      expect(onSubmit).toHaveBeenLastCalledWith(['card-1', 'card-1'], 'round-1')
      expect(result.current.submitFailed).toBe(false)
      expect(reportIssue).toHaveBeenCalledTimes(1)
      expect(reportIssue).toHaveBeenCalledWith('vote_submit_failed', {
        attempt: 1,
      })
    },
  )

  it('neither retries nor flags a cast whose round the shared state has left', async () => {
    // The write found the shared round already past 'round-1' (not yet
    // rendered here) and wrote nothing.
    const onSubmit = jest.fn(async () => false)
    const { result, pick, startCast } = setup({ onSubmit })
    pick('card-1')

    await startCast().finish()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(reportIssue).not.toHaveBeenCalled()
    expect(result.current.submitFailed).toBe(false)
    expect(result.current.isSubmitting).toBe(false)
  })

  it('gives up after the retry and lets the user cast again', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('offline'))
    const { result, pick, startCast } = setup({ onSubmit })
    pick('card-1')

    await startCast().finish()

    expect(onSubmit).toHaveBeenCalledTimes(2)
    expect(result.current.submitFailed).toBe(true)
    expect(result.current.canVote).toBe(true)
    expect(result.current.votes).toEqual(['card-1'])
    expect(reportIssue).toHaveBeenLastCalledWith('vote_submit_failed', {
      attempt: 2,
    })
  })

  it.each([
    [
      'the vote closes and reopens',
      [{ state: VotingState.CLOSED }, { state: VotingState.OPEN }],
    ],
    [
      'the submissions start over while it stays open',
      [{ roundId: 'round-2' }],
    ],
  ])(
    'drops the picks and a failed cast once %s',
    async (_, rounds: Partial<Props>[]) => {
      const onSubmit = jest.fn().mockRejectedValue(new Error('offline'))
      const { result, rerender, props, pick, startCast } = setup({ onSubmit })
      pick('card-1')
      await startCast().finish()

      for (const round of rounds) rerender({ ...props, onSubmit, ...round })

      expect(result.current.votes).toEqual([])
      expect(result.current.submitFailed).toBe(false)
    },
  )

  it.each([
    ['the vote closed', { state: VotingState.CLOSED }],
    [
      'it was reset and reopened',
      { state: VotingState.OPEN, roundId: 'round-2' },
    ],
  ])(
    'does not retry a rejected cast once %s in the meantime',
    async (_, nextRound: Partial<Props>) => {
      const onSubmit = jest.fn().mockRejectedValue(new Error('offline'))
      const { result, rerender, props, pick, startCast } = setup({ onSubmit })
      pick('card-1')

      const casting = startCast()
      await act(() => jest.advanceTimersByTimeAsync(0)) // first attempt fails
      rerender({ ...props, onSubmit, ...nextRound })
      await casting.finish()

      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(reportIssue).toHaveBeenCalledTimes(1)
      expect(result.current.submitFailed).toBe(false)
      expect(result.current.isSubmitting).toBe(false)
    },
  )
})
