import { act, renderHook } from '@testing-library/react'
import { useVoting } from './use-voting'
import { VotingMode, VotingState } from '@/enums'
import { reportIssue } from '@/utils/telemetry'

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

type Props = Parameters<typeof useVoting>[0]

function setup(overrides: Partial<Props> = {}) {
  const props: Props = {
    state: VotingState.OPEN,
    mode: VotingMode.MULTI,
    limit: 3,
    submitted: undefined,
    onSubmit: jest.fn(async () => {}),
    ...overrides,
  }
  const view = renderHook((current: Props) => useVoting(current), {
    initialProps: props,
  })
  const pick = (...ids: string[]) => {
    for (const id of ids) act(() => view.result.current.addMyVote(id))
  }
  return { ...view, props, pick }
}

describe('hooks/use-voting', () => {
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

  it('blocks picks while the cast is on its way', async () => {
    const cast: { finish?: () => void } = {}
    const onSubmit = jest.fn(
      () => new Promise<void>(resolve => (cast.finish = resolve)),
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
      cast.finish?.()
      await submitting
    })
    expect(result.current.isSubmitting).toBe(false)
    expect(onSubmit).toHaveBeenCalledWith(['card-1'])
  })

  it('retries a rejected cast once', async () => {
    const onSubmit = jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementationOnce(async () => {})
    const { result, pick } = setup({ onSubmit })
    pick('card-1', 'card-1')

    await act(() => result.current.submitVotes())

    expect(onSubmit).toHaveBeenCalledTimes(2)
    expect(onSubmit).toHaveBeenLastCalledWith(['card-1', 'card-1'])
    expect(result.current.submitFailed).toBe(false)
    expect(reportIssue).toHaveBeenCalledTimes(1)
    expect(reportIssue).toHaveBeenCalledWith('vote_submit_failed', {
      attempt: 1,
    })
  })

  it('gives up after the retry and lets the user cast again', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('offline'))
    const { result, pick } = setup({ onSubmit })
    pick('card-1')

    await act(() => result.current.submitVotes())

    expect(onSubmit).toHaveBeenCalledTimes(2)
    expect(result.current.submitFailed).toBe(true)
    expect(result.current.canVote).toBe(true)
    expect(result.current.votes).toEqual(['card-1'])
    expect(reportIssue).toHaveBeenLastCalledWith('vote_submit_failed', {
      attempt: 2,
    })
  })

  it('drops the picks and a failed cast once the vote stops being open', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('offline'))
    const { result, rerender, props, pick } = setup({ onSubmit })
    pick('card-1')
    await act(() => result.current.submitVotes())

    rerender({ ...props, onSubmit, state: VotingState.CLOSED })
    rerender({ ...props, onSubmit, state: VotingState.OPEN })

    expect(result.current.votes).toEqual([])
    expect(result.current.submitFailed).toBe(false)
  })
})
