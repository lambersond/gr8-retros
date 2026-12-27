import { isAwaitingSave, saveChoice } from './save-choice'

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

const KEY = 'discussed card-1'

describe('providers/retro-board/cards/save-choice', () => {
  // Every save waits until the test answers it, in the order they were sent.
  let answers: ((ok: boolean) => Promise<void>)[]
  const show = jest.fn()
  const send = jest.fn()
  const share = jest.fn(async () => {})

  const save = (choice: boolean, key = KEY) =>
    saveChoice({ key, choice, issue: 'card', show, save: send, share })

  beforeEach(() => {
    answers = []
    send.mockImplementation(
      () =>
        new Promise<void>((resolve, reject) => {
          answers.push(async ok => {
            if (ok) resolve()
            else reject(new Error('refused'))
            await new Promise(done => setTimeout(done))
          })
        }),
    )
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
    expect(isAwaitingSave(KEY, false)).toBe(true)

    await answers[0](true)
    expect(isAwaitingSave(KEY, false)).toBe(false)
  })

  it('saves a change made mid-save after the first, and shares only the last', async () => {
    save(true)
    save(false)

    expect(show.mock.calls).toEqual([[true], [false]])
    expect(send.mock.calls).toEqual([[true]])

    await answers[0](true)
    expect(send.mock.calls).toEqual([[true], [false]])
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
    isAwaitingSave(KEY, true)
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

  it('keeps apart what is about something else', async () => {
    save(true)
    save(false, 'upvoted card-1 me')

    expect(send.mock.calls).toEqual([[true], [false]])
    expect(isAwaitingSave('upvoted card-1 someone', true)).toBe(false)

    await answers[1](true)
    expect(share.mock.calls).toEqual([[false]])
    await answers[0](true)
  })
})
