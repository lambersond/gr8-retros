import { renderHook } from '@test-utils'
import { useNoteLook } from './use-note-look'
import { COLUMN_PALETTES, NOTE_PALETTE } from '@/constants'

const [PALETTE] = COLUMN_PALETTES
const mockColumns = [
  { columnType: 'GOOD', emoji: '👍', label: 'Went well', ...PALETTE },
  { columnType: 'OWN', label: 'Ours', lightTitleBg: '#112233' },
]
jest.mock('@/providers/retro-board/columns', () => ({
  useBoardColumns: () => ({ columns: mockColumns }),
}))

describe('useNoteLook', () => {
  it.each([
    [
      'the paper of a column',
      ['GOOD'],
      { paper: PALETTE.lightBorder, from: '👍 Went well' },
    ],
    [
      'the exact color people gave a column, with text to match',
      ['OWN', 'auto'],
      { paper: '#112233', ink: '#ffffff', from: 'Ours' },
    ],
    [
      'the color that was picked',
      ['GOOD', 'blue'],
      { paper: '#bfdbfe', from: '👍 Went well' },
    ],
    ['its own color', ['NOTES'], { paper: NOTE_PALETTE.lightBorder }],
    [
      'its own color if the picked one is gone',
      ['NOTES', 'teal'],
      { paper: NOTE_PALETTE.lightBorder },
    ],
  ] as const)('gives a note %s', (_, [column, color], look) => {
    const { result } = renderHook(() => useNoteLook())
    expect(result.current(column, color)).toMatchObject(look)
  })
})
