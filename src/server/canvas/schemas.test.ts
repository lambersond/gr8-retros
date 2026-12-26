import { notesSchema, placesSchema } from './schemas'

const ID = '019b4c1e-7a10-7c3e-8a55-0123456789ab'
const note = { id: ID, content: ' Slow builds ', x: 1.6, y: -1e9 }

describe('server/canvas/schemas', () => {
  it('tidies up notes and places', () => {
    expect(notesSchema.parse([note])).toEqual([
      { id: ID, content: 'Slow builds', x: 2, y: -10_000 },
    ])
    const fromPhone = { id: ID, content: 'x', isAnonymous: true }
    expect(notesSchema.parse([fromPhone])).toEqual([fromPhone])
    expect(placesSchema.parse({ a: { x: 0.4, y: 1e9 } })).toEqual({
      a: { x: 0, y: 10_000 },
    })
  })

  it.each([
    ['nothing', []],
    ['more than fit in one message', Array.from({ length: 26 }, () => note)],
    ['an id of its own making', [{ ...note, id: 'x' }]],
    ['an empty note', [{ ...note, content: '  ' }]],
    ['a note that is too long', [{ ...note, content: 'x'.repeat(256) }]],
    ['half a place', [{ id: ID, content: 'x', x: 0 }]],
  ])('refuses %s', (_, notes) => {
    expect(notesSchema.safeParse(notes).success).toBe(false)
  })

  it('refuses too many places at once', () => {
    const many = Array.from({ length: 51 }, (_, i) => [i, { x: 0, y: 0 }])
    expect(placesSchema.safeParse(Object.fromEntries(many)).success).toBe(false)
  })
})
