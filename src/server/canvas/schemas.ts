import { z } from 'zod'
import {
  MAX_NOTE_LENGTH,
  MAX_NOTES_PER_SAVE,
  MAX_PLACES_PER_SAVE,
} from '@/utils/canvas/constants'
import { toPoint } from '@/utils/canvas/layout'

const point = { x: z.number(), y: z.number() }

export const notesSchema = z
  .array(
    z
      .object({
        id: z.uuid(),
        content: z.string().trim().min(1).max(MAX_NOTE_LENGTH),
        ...point,
      })
      .transform(note => ({ ...note, ...toPoint(note) })),
  )
  .min(1)
  .max(MAX_NOTES_PER_SAVE)

export const placesSchema = z
  .record(
    z.string(),
    z.object(point).transform(at => toPoint(at)),
  )
  .refine(places => Object.keys(places).length <= MAX_PLACES_PER_SAVE)
