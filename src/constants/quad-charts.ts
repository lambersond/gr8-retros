import type { QuadChart } from '@/types'

/** The quad charts there are, each from left to right and from top to bottom. */
export const QUAD_CHARTS: {
  template: QuadChart['template']
  label: string
  quadrants: { name: string; hint: string }[]
}[] = [
  {
    template: 'impact',
    label: 'Impact / Effort',
    quadrants: [
      { name: 'Quick wins', hint: 'High impact, low effort' },
      { name: 'Big projects', hint: 'High impact, high effort' },
      { name: 'Fill-ins', hint: 'Low impact, low effort' },
      { name: 'Not now', hint: 'Low impact, high effort' },
    ],
  },
  {
    template: 'eisenhower',
    label: 'Eisenhower Matrix',
    quadrants: [
      { name: 'Do first', hint: 'Urgent and important' },
      { name: 'Schedule', hint: 'Important, not urgent' },
      { name: 'Delegate', hint: 'Urgent, not important' },
      { name: 'Drop', hint: 'Not urgent, not important' },
    ],
  },
  {
    template: 'swot',
    label: 'SWOT',
    quadrants: [
      { name: 'Strengths', hint: 'What we do well' },
      { name: 'Weaknesses', hint: 'What holds us back' },
      { name: 'Opportunities', hint: 'What could help us' },
      { name: 'Threats', hint: 'What could hurt us' },
    ],
  },
]
