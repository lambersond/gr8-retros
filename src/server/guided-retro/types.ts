/**
 * What starting a guided retro takes:
 * - `included`: nothing, a paid plan covers it
 * - `restart`: nothing, one was already used on this board recently
 * - `free`: one of the person's free guided retros
 * - `used-up`: more than they have left, so they can't start
 */
export type GuidedRetroAccess = 'included' | 'restart' | 'free' | 'used-up'

export type GuidedRetroStatus = {
  access: GuidedRetroAccess
  /** How many of their free guided retros the person has left. */
  remaining: number
}
