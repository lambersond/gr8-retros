import { reportIssue } from './telemetry'

// Runs against the real @vercel/analytics, which hands events to window.va.
describe('utils/telemetry', () => {
  const va = jest.fn()
  let warn: jest.SpyInstance

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    Object.assign(globalThis, { va })
  })

  afterEach(() => {
    warn.mockRestore()
    Reflect.deleteProperty(globalThis, 'va')
  })

  it('logs the issue and sends it to analytics without the unset details', () => {
    reportIssue('vote_submit_failed', { attempt: 2, code: undefined })

    expect(warn).toHaveBeenCalledWith('[gr8-retros] vote_submit_failed', {
      attempt: 2,
    })
    expect(va).toHaveBeenCalledWith('event', {
      name: 'vote_submit_failed',
      data: { attempt: 2 },
      options: undefined,
    })
  })
})
