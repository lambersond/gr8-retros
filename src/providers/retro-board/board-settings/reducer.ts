import { boardCardActionHandlers } from './action-hander'
import type {
  BoardSettingsReducerAction,
  BoardSettingsReducerState,
} from './types'

export function reducer(
  state: BoardSettingsReducerState,
  action: BoardSettingsReducerAction,
): BoardSettingsReducerState {
  const handler = boardCardActionHandlers[action.type]
  return handler ? handler(state, action as never) : state
}
