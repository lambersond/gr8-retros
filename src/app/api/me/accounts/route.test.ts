/**
 * @jest-environment node
 */
import { DELETE } from './route'
import type { NextRequest } from 'next/server'

type Row = { provider: string; providerAccountId: string; userId: string }

let mockRows: Row[]

const mockMatches = (where: Partial<Row>) => (row: Row) =>
  Object.entries(where).every(([key, value]) => row[key as keyof Row] === value)

jest.mock('@/auth', () => ({ auth: async () => ({ user: { id: 'me' } }) }))
jest.mock('@/clients/prisma', () => {
  return {
    __esModule: true,
    default: {
      account: {
        count: async ({ where }: { where: Partial<Row> }) =>
          mockRows.filter(mockMatches(where)).length,
        deleteMany: async ({ where }: { where: Partial<Row> }) => {
          const before = mockRows.length
          mockRows = mockRows.filter(row => !mockMatches(where)(row))
          return { count: before - mockRows.length }
        },
      },
    },
  }
})

const unlink = (provider: string, providerAccountId: string) =>
  DELETE({
    json: async () => ({ provider, providerAccountId }),
  } as NextRequest)

describe('app/api/me/accounts DELETE', () => {
  beforeEach(() => {
    mockRows = [
      { provider: 'github', providerAccountId: '1', userId: 'me' },
      { provider: 'google', providerAccountId: '2', userId: 'me' },
      { provider: 'github', providerAccountId: '999', userId: 'someone-else' },
    ]
  })

  it("removes one of the caller's own sign-in methods", async () => {
    const response = await unlink('github', '1')

    expect(response.status).toBe(200)
    expect(mockRows.map(row => row.providerAccountId)).toEqual(['2', '999'])
  })

  it("leaves someone else's sign-in method alone", async () => {
    const response = await unlink('github', '999')

    expect(response.status).toBe(404)
    expect(mockRows).toHaveLength(3)
  })
})
