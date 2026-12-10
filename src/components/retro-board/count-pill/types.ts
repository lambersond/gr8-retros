export type CountPillProps = {
  value: number
  /** What the number means, read out in its place, e.g. "3 votes per person". */
  phrase: string
  /** Surface classes; defaults to a tint of the surrounding text colour. */
  className?: string
}
