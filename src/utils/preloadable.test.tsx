import { type ComponentType, lazy, Suspense } from 'react'
import { render, screen, userEvent } from '@test-utils'
import { preloadable } from './preloadable'

const Note = ({ label }: { label: string }) => <input aria-label={label} />

const show = (Component: ComponentType<{ label: string }>) => (
  <Suspense fallback='Loading'>
    <Component label='Note' />
  </Suspense>
)

describe('utils/preloadable', () => {
  it('shows at once when it was fetched before', async () => {
    const Preloaded = preloadable(async () => Note)
    await Preloaded.preload()

    render(show(Preloaded))

    expect(screen.getByLabelText('Note')).toBeInTheDocument()
  })

  it('is fetched when it is opened, also after fetching it ahead failed', async () => {
    const load = jest
      .fn(async (): Promise<typeof Note> => Note)
      .mockRejectedValueOnce(new Error('offline'))
    const Preloaded = preloadable(load)
    await Preloaded.preload()

    render(show(Preloaded))
    expect(screen.getByText('Loading')).toBeInTheDocument()

    expect(await screen.findByLabelText('Note')).toBeInTheDocument()
  })

  // First met while what is around it was still being fetched: then it is on
  // screen as the lazy one, with its file already there.
  it('keeps what was typed when it is drawn again', async () => {
    const Preloaded = preloadable(async () => Note)
    const Around = lazy(async () => ({ default: Preloaded }))
    const { rerender } = render(show(Around))
    await userEvent.type(await screen.findByLabelText('Note'), 'Hello')

    rerender(show(Around))

    expect(screen.getByLabelText('Note')).toHaveValue('Hello')
  })
})
