import { render, screen } from '@test-utils'
import NotesPage from './notes/page'
import RetroPage from './page'

const mockShowId = ({ id }: { id: string }) => <p>{id}</p>
jest.mock('@/components/retro-board/retro-board-container', () => ({
  RetroBoardContainer: (props: { id: string }) => mockShowId(props),
}))
jest.mock('@/components/retro-board/phone-notes', () => ({
  PhoneNotesContainer: (props: { id: string }) => mockShowId(props),
}))

describe('app/retro/[id]', () => {
  // Twice would make it `50P split`.
  it.each([
    ['board', RetroPage],
    ['notes', NotesPage],
  ])('decodes the name in the address of the %s page once', async (_, Page) => {
    const params = Promise.resolve({ id: '50%2550%20split' })

    render(await Page({ params }))

    expect(screen.getByText('50%50 split')).toBeInTheDocument()
  })
})
