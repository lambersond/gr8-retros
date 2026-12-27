import { render, screen, userEvent } from '@test-utils'
import { ErrorScreen } from './error-screen'
import { reportIssue } from '@/utils/telemetry'

jest.mock('@/utils/telemetry')

describe('components/error-screen', () => {
  it.each([
    ['an error', new TypeError('Robin wrote this'), 'TypeError'],
    ['anything else', 'Robin wrote this', 'string'],
  ])('reports %s without what it says', (_, error, name) => {
    render(<ErrorScreen error={error} />)

    expect(screen.getByRole('alert')).not.toHaveTextContent('Robin')
    expect(jest.mocked(reportIssue).mock.calls).toEqual([
      ['page_crashed', { name }],
    ])
  })

  it('reloads the page', async () => {
    // jsdom can't, and says so.
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    render(<ErrorScreen error={new Error('No')} />)

    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))

    expect(String(log.mock.lastCall?.[0])).toMatch(/navigation/)
    log.mockRestore()
  })
})
