import { StrictMode } from 'react'
import { renderHook } from '@test-utils'
import { useWasShown } from './use-was-shown'
import type { Board } from '@/types'

const load = () => ({ id: 'board-1' }) as Board
const show = (board: Board) =>
  renderHook(() => useWasShown(board), { wrapper: StrictMode })

describe('components/retro-board/hooks/use-was-shown', () => {
  it('knows a copy that is brought back from one that was loaded anew', () => {
    const board = load()

    const first = show(board)
    first.rerender()
    expect(first.result.current).toBe(false)
    first.unmount()

    expect(show(board).result.current).toBe(true)
    expect(show(load()).result.current).toBe(false)
  })
})
