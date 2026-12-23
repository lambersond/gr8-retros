import { isAwaitingSave, saveDiscussed } from './save-discussed'

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

const CARD_ID = 'card-1'

const sentValues = () =>
  (globalThis.fetch as jest.Mock).mock.calls.map(
    ([, init]) => JSON.parse(init.body).isDiscussed,
  )

describe('providers/retro-board/cards/save-discussed', () => {
  // Every request waits until the test answers it, in the order they were sent.
  let answers: ((ok: boolean) => Promise<void>)[]
  const show = jest.fn()
  const share = jest.fn(async () => {})

  const save = (isDiscussed: boolean) =>
    saveDiscussed({ cardId: CARD_ID, isDiscussed, show, share })

  beforeEach(() => {
    jest.clearAllMocks()
    answers = []
    globalThis.fetch = jest.fn(
      () =>
        new Promise(resolve => {
          answers.push(async ok => {
            resolve({ ok } as Response)
            await new Promise(done => setTimeout(done))
          })
        }),
    ) as jest.Mock
  })

  it('shows the change before it is saved, and shares it only after', async () => {
    save(true)

    expect(show.mock.calls).toEqual([[true]])
    expect(share).not.toHaveBeenCalled()

    await answers[0](true)

    expect(share.mock.calls).toEqual([[true]])
  })

  it('holds back changes others share only while it is saving', async () => {
    save(true)
    expect(isAwaitingSave(CARD_ID, false)).toBe(true)

    await answers[0](true)
    expect(isAwaitingSave(CARD_ID, false)).toBe(false)
  })

  it('saves a change made mid-save after the first, and shares only the last', async () => {
    save(true)
    save(false)

    expect(show.mock.calls).toEqual([[true], [false]])
    expect(sentValues()).toEqual([true])

    await answers[0](true)
    expect(sentValues()).toEqual([true, false])
    expect(share).not.toHaveBeenCalled()

    await answers[1](true)
    expect(share.mock.calls).toEqual([[false]])
  })

  it('puts the card back and shares nothing when the save fails', async () => {
    save(true)
    await answers[0](false)

    expect(show.mock.calls).toEqual([[true], [false]])
    expect(share).not.toHaveBeenCalled()
  })

  it('leaves the card as someone else marked it when the save fails', async () => {
    save(true)
    isAwaitingSave(CARD_ID, true)
    await answers[0](false)

    expect(show).toHaveBeenLastCalledWith(true)
  })

  it('puts the card back when the board could not be told', async () => {
    share.mockRejectedValueOnce(new Error('channel suspended'))
    save(true)
    await answers[0](true)

    expect(show.mock.calls).toEqual([[true], [false]])
  })

  it('goes back to what was saved when a later change fails', async () => {
    save(true)
    save(false)
    await answers[0](true)
    await answers[1](false)

    expect(show.mock.calls).toEqual([[true], [false], [true]])
    expect(share.mock.calls).toEqual([[true]])
  })

  it('treats a lost connection as a failed save', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('offline'))

    await save(true)

    expect(show).toHaveBeenLastCalledWith(false)
    expect(share).not.toHaveBeenCalled()
  })
})
