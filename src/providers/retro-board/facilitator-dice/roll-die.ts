import {
  executeRoll,
  toDiceBoxNotation,
  type DieSides,
} from '@lambersond/3d-dice-core'

// ─── TEMPORARY EASTER EGG ────────────────────────────────────────────────────
// dbenson rolls a d100 (and therefore basically always wins). To remove: delete
// this block, drop `type DieSides` from the core import above, and inline
// `sides: 20` in the executeRoll call below.
const EASTER_EGG_EMAIL = 'dbenson@rise8.us'
const facilitatorDieSides = (email: string): DieSides =>
  email === EASTER_EGG_EMAIL ? 100 : 20
// ─── END TEMPORARY EASTER EGG ────────────────────────────────────────────────

/**
 * Rolls the facilitator die up front with an RNG, so the result never depends
 * on the physics settling. The notation forces the animated die (on every
 * client) to land on that result.
 */
export function rollFacilitatorDie(email: string) {
  const rolled = executeRoll({
    pools: [{ sides: facilitatorDieSides(email), count: 1 }],
    modifier: 0,
  })
  return { result: rolled.total, notation: toDiceBoxNotation(rolled) }
}
