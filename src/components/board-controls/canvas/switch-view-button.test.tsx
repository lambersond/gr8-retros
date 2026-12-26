import { mockManyFetch, screen, useUser } from '@test-utils'
import { SwitchViewButton } from './switch-view-button'

let mockIsCanvas: boolean
const mockSetPopoverOpen = jest.fn()
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({ boardId: 'My retro?', isCanvas: mockIsCanvas }),
}))
jest.mock('@/components/common', () => ({
  usePopover: () => ({ setOpen: mockSetPopoverOpen }),
}))
jest.mock('@/utils/telemetry')

describe('SwitchViewButton', () => {
  it.each([
    ['Open Board Canvas', false],
    ['Back to Columns', true],
  ])('%s: again if it fails', async (name, isCanvas) => {
    mockIsCanvas = isCanvas
    const fetchMock = mockManyFetch([{ status: 500 }, {}])
    const { user } = useUser(<SwitchViewButton />)

    await user.click(screen.getByRole('button', { name }))
    expect(screen.getByRole('alert')).toHaveTextContent('switch')
    expect(mockSetPopoverOpen).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name }))
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/board/My%20retro%3F/view',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ isCanvas: !isCanvas }),
      }),
    )
    expect(mockSetPopoverOpen).toHaveBeenCalledWith(false)
  })
})
