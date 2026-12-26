// Instead of the writer's id. Not empty: what others wrote is veiled in the
// first step of a guided retro, and that goes by this id being someone else's.
const NOBODY = 'anonymous'

type Card = { creatorId: string; isAnonymous: boolean }

/**
 * A card as others may have it: with nothing in it that says who wrote it, if
 * that is to stay unknown. With `viewerId`, as that person may have it.
 */
export const withoutWriter = <T extends Card>(card: T, viewerId?: string): T =>
  card.isAnonymous && card.creatorId !== viewerId
    ? { ...card, creatorId: NOBODY }
    : card
