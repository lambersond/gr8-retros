import type { BoardSettingsInternalActionType } from '../enums'
import type { BoardSettingsMessageData } from './channel-messages'
import type { BoardSettingsReducerState } from './provider'

export type ActionHandler<
  A extends BoardSettingsReducerAction = BoardSettingsReducerAction,
> = (state: BoardSettingsReducerState, action: A) => BoardSettingsReducerState

export type BoardSettingsReducerAction =
  | { type: BoardSettingsInternalActionType.OPEN_SIDEBAR }
  | { type: BoardSettingsInternalActionType.CLOSE_SIDEBAR }
  | BoardSettingsMessageData
