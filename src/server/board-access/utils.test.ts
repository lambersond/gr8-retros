import { canOpenBoard } from './utils'

const PRIVATE = {
  isPrivate: true,
  privateOpenAccess: false,
  ownerId: 'owner',
  members: [{ user: { id: 'owner' } }, { user: { id: 'member' } }],
}

describe('server/board-access/utils', () => {
  it.each([
    ['a stranger', 'a public board', { ...PRIVATE, isPrivate: false }, true],
    [
      'a stranger',
      'a private board with open access',
      { ...PRIVATE, privateOpenAccess: true },
      true,
    ],
    ['a stranger', 'a board without settings', undefined, true],
    ['a stranger', 'a private board', PRIVATE, false],
    ['member', 'a private board', PRIVATE, true],
    ['owner', 'a private board', { ...PRIVATE, members: [] }, true],
  ])('%s opening %s', (userId, _, settings, expected) => {
    expect(canOpenBoard(settings, userId)).toBe(expected)
  })
})
