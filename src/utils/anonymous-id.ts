import { validate as isUuid } from 'uuid'

/**
 * Whether an id can belong to a guest. Guests pick their own id (a UUID kept in
 * a cookie), so it proves nothing and must never pass for an account: account
 * ids are cuids (see User in schema.prisma), which are never UUIDs.
 */
export function isAnonymousId(id: string | undefined): id is string {
  return isUuid(id)
}
