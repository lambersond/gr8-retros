import { BoardSettingsMessageType } from './enums'
import { reducer } from './reducer'
import type { BoardSettingsReducerState } from './types'

describe('providers/retro-board/board-settings/reducer', () => {
  it.each([
    ['turns a canvas into columns', true, { isCanvas: false }, false],
    ['leaves a canvas alone', true, { music: true }, true],
    ['never makes a canvas of columns', false, { isCanvas: true }, false],
  ])('%s when settings arrive', (_, isCanvas, payload, expected) => {
    const state = { settings: { isCanvas } } as BoardSettingsReducerState
    const { settings } = reducer(state, {
      type: BoardSettingsMessageType.UPDATE_BOARD_SETTINGS,
      payload: payload as never,
    })
    expect(settings.isCanvas).toBe(expected)
  })
})
