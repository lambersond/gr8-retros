import { track } from '@vercel/analytics'

type IssueDetails = Record<string, string | number | boolean | undefined>

/**
 * Records an anonymous diagnostic event for realtime problems that only show
 * up with many people at once. Never pass names, emails or user ids.
 *
 * Logged to the console always; also sent to Vercel Analytics, which only
 * records custom events on paid plans (dropped silently otherwise).
 */
export function reportIssue(event: string, details: IssueDetails = {}) {
  const properties = Object.fromEntries(
    Object.entries(details).filter(([, value]) => value !== undefined),
  ) as Record<string, string | number | boolean>

  console.warn(`[gr8-retros] ${event}`, properties)
  try {
    track(event, properties)
  } catch {
    // Analytics is best effort; the console warning above is the fallback.
  }
}
