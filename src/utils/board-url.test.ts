import { boardApiPath, boardPath, newBoardId } from './board-url'
import { decodeBoardId } from '@/lib/board-id'

const NAMES = [
  'Sprint 12',
  'Sprint #12',
  'What now?',
  '100% Sprint',
  '50%50 split',
  'Q1/Q2',
  'Us & Them + Co',
  'Été 🎉',
]

describe('utils/board-url', () => {
  it.each(NAMES)('keeps all of %j in one part of the address', name => {
    for (const path of [boardPath(name), boardApiPath(name, 'cards')]) {
      const { pathname, search, hash } = new URL(path, 'https://retros.test')
      const parts = pathname.split('/').map(part => decodeURIComponent(part))
      expect(parts).toContain(name)
      expect(search + hash).toBe('')
    }
  })

  it.each([...NAMES, '60%40', 'My%20Board'])(
    'leads to the board that was made for %j',
    name => {
      const id = newBoardId(name)

      expect(decodeBoardId(boardPath(id))).toBe(`/retro/${id}`)
    },
  )

  it('keeps leading to where a board from before June 2026 has been since', () => {
    expect(boardPath('My%20Board')).toBe('/retro/My%20Board')
    expect(boardApiPath('My%20Board', 'cards')).toBe(
      '/api/board/My%2520Board/cards',
    )
  })
})
