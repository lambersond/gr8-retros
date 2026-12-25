/**
 * @jest-environment node
 */
import * as repository from './card-group-repository'
import { nameCardGroup } from './card-group-service'
import { generateGroupLabel } from '@/server/ai/generate-group-label'

jest.mock('@/lib/ably', () => ({}))
jest.mock('@/lib/auth-handlers', () => ({
  getSessionUserIdOrCookie: async () => 'ann',
}))
jest.mock('@/server/ai/generate-group-label', () => ({
  generateGroupLabel: jest.fn(),
}))
jest.mock('@/server/board-access', () => ({
  boardAccessService: { requireCardGroupAccess: jest.fn() },
}))
jest.mock('./card-group-repository', () => ({
  getCardGroupById: jest.fn(),
  replaceCardGroupLabel: jest.fn(),
}))

describe('server/card-group/card-group-service', () => {
  // Named by someone while the AI was thinking: the label is no longer `from`.
  it.each([
    ['names a new group', 'Slow builds', true, true, 'Pipeline'],
    ['leaves a name someone typed', 'Typed', true, true, undefined],
    [
      'is off unless the board turned it on',
      'Slow builds',
      false,
      true,
      undefined,
    ],
    [
      'gives way to a name typed meanwhile',
      'Slow builds',
      true,
      false,
      undefined,
    ],
  ])('AI naming %s', async (_, label, isOn, isReplaced, expected) => {
    jest.mocked(repository.getCardGroupById).mockResolvedValue({
      label,
      cards: [{ content: 'Slow builds' }, { content: 'Flaky tests' }],
      retroSession: { settings: { aiCardGroupNamingEnabled: isOn } },
    } as never)
    jest.mocked(repository.replaceCardGroupLabel).mockResolvedValue(isReplaced)
    jest.mocked(generateGroupLabel).mockResolvedValue('Pipeline')

    await expect(nameCardGroup('g')).resolves.toBe(expected)

    const asksAi = isOn && label === 'Slow builds'
    expect(generateGroupLabel).toHaveBeenCalledTimes(asksAi ? 1 : 0)
  })
})
