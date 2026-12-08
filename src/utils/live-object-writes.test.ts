import { toWritePromise } from './live-object-writes'

describe('utils/live-object-writes', () => {
  describe('toWritePromise', () => {
    const refused = new Error('Channel is detached')

    it.each([
      [
        'thrown synchronously',
        () => {
          throw refused
        },
      ],
      ['rejected', () => Promise.reject(refused)],
    ])('hands back a write that is %s as a rejection', async (_, write) => {
      let written!: Promise<void>

      expect(() => {
        written = toWritePromise(write)
      }).not.toThrow()
      await expect(written).rejects.toBe(refused)
    })

    it('resolves once the write does', async () => {
      await expect(toWritePromise(async () => {})).resolves.toBeUndefined()
    })
  })
})
