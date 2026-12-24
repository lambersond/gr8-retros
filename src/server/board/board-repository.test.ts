/**
 * @jest-environment node
 */
import { Prisma } from '@prisma/client'
import { prismaMock } from '../../../jest.setup'
import { createBoard } from './board-repository'

describe('server/board/board-repository', () => {
  it('creates boards with Guided Mode on, by leaving it to the default', async () => {
    await createBoard({ boardName: 'Sprint 12', ownerId: 'me' })

    const { settings } = prismaMock.retroSession.create.mock.calls[0][0].data
    expect(settings?.create).toHaveProperty('ownerId', 'me')
    expect(settings?.create).not.toHaveProperty('isGuidedModeEnabled')

    const defaults = Prisma.dmmf.datamodel.models.find(
      model => model.name === 'BoardSettings',
    )?.fields
    expect(defaults).toContainEqual(
      expect.objectContaining({ name: 'isGuidedModeEnabled', default: true }),
    )
  })
})
