import { writeWithRetry } from './live-session'

describe('providers/retro-board/facilitator-dice/live-session', () => {
  describe('writeWithRetry', () => {
    afterEach(() => {
      jest.useRealTimers()
    })

    it('retries once, then resolves undelivered (even if the write throws at once)', async () => {
      const write = jest.fn((): Promise<void> => {
        throw new Error('Channel suspended')
      })

      await expect(writeWithRetry(write)).resolves.toEqual({
        delivered: false,
      })
      expect(write).toHaveBeenCalledTimes(2)
    })

    it('waits `retryAfterMs` before the retry', async () => {
      jest.useFakeTimers()
      const write = jest
        .fn<Promise<void>, []>()
        .mockRejectedValue(new Error('Refused'))

      const result = writeWithRetry(write, 500)
      await jest.advanceTimersByTimeAsync(499)
      expect(write).toHaveBeenCalledTimes(1)
      await jest.advanceTimersByTimeAsync(1)

      await expect(result).resolves.toEqual({ delivered: false })
      expect(write).toHaveBeenCalledTimes(2)
    })

    it('passes on what the write returns once delivered', async () => {
      const write = jest
        .fn<Promise<string>, []>()
        .mockRejectedValueOnce(new Error('Refused'))
        .mockResolvedValueOnce('written')

      await expect(writeWithRetry(write)).resolves.toEqual({
        delivered: true,
        value: 'written',
      })
    })
  })
})
