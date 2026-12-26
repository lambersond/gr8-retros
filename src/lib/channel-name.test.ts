import { accessRequestsChannel, boardChannel } from './channel-name'

const NEEDS_ANOTHER = [
  '[Team A] Sprint',
  ' [Team A] Sprint',
  '[?rewind=1]Sprint 12',
  '[meta]channel.lifecycle',
  ':a',
  '*',
  'team:*',
  '*:a',
  ' * ',
  'Sprint\n12',
  accessRequestsChannel('someone'),
  'constructor',
  '__proto__',
]

describe('lib/channel-name', () => {
  // Boards that are open keep their channel when a new version goes live.
  it.each(['Sprint 12', 'team: a & b', '80%20 rule', 'Sprint *1*', 'A [B]: c'])(
    'leaves %j alone',
    boardId => {
      expect(boardChannel(boardId)).toBe(boardId)
    },
  )

  it('gives a name Ably reads differently one of its own', () => {
    const names = NEEDS_ANOTHER.map(boardId => boardChannel(boardId))

    for (const name of names) expect(name).toMatch(/^coded-board\/[\da-z-]+$/)
    expect(new Set(names).size).toBe(names.length)
  })

  it('does not let a board be named after the channel of another', () => {
    const channel = boardChannel('[Team A] Sprint')

    expect(boardChannel(channel)).not.toBe(channel)
  })
})
