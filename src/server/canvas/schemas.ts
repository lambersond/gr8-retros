import { z } from 'zod'
import { NOTE_COLORS } from '@/constants/columns/themes'
import { QUAD_CHARTS } from '@/constants/quad-charts'
import {
  AUTO_COLOR,
  MAX_NOTE_LENGTH,
  MAX_NOTES_PER_SAVE,
  MAX_CHANGES_PER_SAVE,
  MAX_NOTES_PER_DELETE,
  MAX_QUADRANT_NAME,
} from '@/utils/canvas/constants'
import { toPoint } from '@/utils/canvas/layout'

const point = { x: z.number(), y: z.number() }
const color = z.enum([...NOTE_COLORS.map(({ name }) => name), AUTO_COLOR])

const note = {
  id: z.uuid(),
  content: z.string().trim().min(1).max(MAX_NOTE_LENGTH),
  isAnonymous: z.boolean().optional(),
}

export const notesSchema = z
  .array(
    z.union([
      z
        .object({
          ...note,
          ...point,
          color: color.optional(),
        })
        .transform(placed => ({ ...placed, ...toPoint(placed) })),
      // From a phone. Strict, as half a place is a mistake.
      z.strictObject(note),
    ]),
  )
  .min(1)
  .max(MAX_NOTES_PER_SAVE)

const isWithinLimit = (changes: object) =>
  Object.keys(changes).length <= MAX_CHANGES_PER_SAVE

export const placesSchema = z
  .record(
    z.string(),
    z.object(point).transform(at => toPoint(at)),
  )
  .refine(isWithinLimit)

export const deletedNotesSchema = z.object({
  ids: z.array(z.string()).min(1).max(MAX_NOTES_PER_DELETE),
  /** Of the notes that are the last ones in their group. */
  places: placesSchema,
})

export const colorsSchema = z.record(z.string(), color).refine(isWithinLimit)

export const viewSchema = z.object({ isCanvas: z.boolean() })

const template = z.enum(QUAD_CHARTS.map(chart => chart.template))

/** The chart to put up, or null for none. */
export const quadChartSchema = z.object({ template: template.nullable() })

export const quadrantSchema = z.object({
  /** The chart it is on, as somebody else can have put up another one. */
  template,
  quadrant: z.int().min(0).max(3),
  name: z.string().trim().min(1).max(MAX_QUADRANT_NAME),
})
