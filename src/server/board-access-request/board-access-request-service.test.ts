/**
 * @jest-environment node
 */
import * as repository from './board-access-request-repository'
import {
  approveAccessRequest,
  rejectAccessRequest,
} from './board-access-request-service'
import { publishMessageToRequester } from '@/lib/ably'

jest.mock('@/lib/ably', () => ({
  publishMessageToChannel: jest.fn(),
  publishMessageToRequester: jest.fn(),
}))
jest.mock('../user', () => ({
  userService: { checkUserHasPermissionOnBoard: async () => true },
}))
jest.mock('./board-access-request-repository')

describe('server/board-access-request/board-access-request-service', () => {
  it.each([
    ['approved', approveAccessRequest, 'ACCESS_REQUEST_APPROVED'],
    ['rejected', rejectAccessRequest, 'ACCESS_REQUEST_REJECTED'],
  ])('tells whoever asked that it was %s', async (_, answer, type) => {
    const request = { settings: { retroSessionId: 'board-1' } }
    jest.mocked(repository.approveRequest).mockResolvedValue(request as never)
    jest.mocked(repository.setRequestStatus).mockResolvedValue(request as never)

    await answer('settings-1', 'requester', 'owner')

    expect(publishMessageToRequester).toHaveBeenCalledWith(
      'requester',
      expect.objectContaining({ data: { type, boardId: 'board-1' } }),
    )
  })
})
