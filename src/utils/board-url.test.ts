import { boardApiPath, boardPath } from './board-url'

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
})
