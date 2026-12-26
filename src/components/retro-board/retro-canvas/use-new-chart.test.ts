import { renderHook } from '@test-utils'
import { useNewChart } from './use-new-chart'
import type { QuadChart } from '@/utils/canvas/types'

const chart = (template: QuadChart['template']): QuadChart => ({
  template,
  isOn: true,
  x: 0,
  y: 0,
  names: [],
})
const show = jest.fn()
const tell = jest.fn()

const setUp = (first?: QuadChart, isBusy = false) => {
  const { rerender } = renderHook(
    (now?: QuadChart) => useNewChart(now, { isBusy: () => isBusy, show, tell }),
    { initialProps: first },
  )
  return (next?: QuadChart) => rerender(next)
}

describe('useNewChart', () => {
  it('shows a chart once it is put up, and not again when it is renamed', () => {
    const change = setUp()

    change(chart('swot'))
    expect(show).toHaveBeenCalledTimes(1)
    change({ ...chart('swot'), names: ['Strong'] })
    expect(show).toHaveBeenCalledTimes(1)
    change(chart('impact'))
    expect(show).toHaveBeenCalledTimes(2)
  })

  it('leaves people who are busy where they are, but tells them', () => {
    setUp(undefined, true)(chart('swot'))

    expect(show).not.toHaveBeenCalled()
    expect(tell).toHaveBeenCalledWith(
      expect.objectContaining({ canShowChart: true }),
    )
  })

  it('has nothing to say about one that was there already', () => {
    const change = setUp(chart('swot'))
    expect(tell).not.toHaveBeenCalled()

    change()
    expect(show).not.toHaveBeenCalled()
    expect(tell).toHaveBeenCalledTimes(1)
  })
})
