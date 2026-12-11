import { GuidedPhase } from '@/enums'

export const GUIDED_PHASE_LABELS: Record<GuidedPhase, string> = {
  [GuidedPhase.REFLECT]: 'Reflect',
  [GuidedPhase.GROUP]: 'Group',
  [GuidedPhase.VOTE]: 'Vote',
  [GuidedPhase.DISCUSS]: 'Discuss',
}
