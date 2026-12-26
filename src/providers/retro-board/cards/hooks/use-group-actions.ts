import { useEffect, useState } from 'react'
import { useChannel } from 'ably/react'
import { BoardCardsMessageType } from '../enums'
import { useBoardCardsDispatch } from '../provider'
import { useBoardId } from '@/hooks/use-board-id'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import {
  editCardGroup,
  groupCards,
  joinCardGroup,
  leaveCardGroup,
  mergeCardGroups,
} from '@/server/card-group/card-group-service'
import { saveJson } from '@/utils/save-json'
import { reportIssue } from '@/utils/telemetry'
import type {
  BoardCardsReducerAction,
  CardGroupState,
  EndedGroup,
  GroupingOutcome,
  GroupingProblem,
} from '../types'
import type {
  GroupCardsParams,
  JoinCardGroupParams,
  LeaveCardGroupParams,
  MergeCardGroupsParams,
} from '@/types'
import type { Places } from '@/utils/canvas/types'

const PROBLEM_SHOWN_MS = 8000

const toDeletions = (ended?: EndedGroup): BoardCardsReducerAction[] =>
  ended ? [{ type: BoardCardsMessageType.DELETE_CARD_GROUP, ...ended }] : []

// On a canvas. Goes out after what frees a card: that puts it where its group was.
const toMoves = (places: Places = {}): BoardCardsReducerAction[] =>
  Object.keys(places).length > 0
    ? [{ type: BoardCardsMessageType.MOVE_ITEMS, places }]
    : []

/**
 * Puts cards in groups and takes them out, wherever that is done from. Each
 * change is saved first, then shown here and to everyone else, so there is
 * never anything to undo. `problem` says why the last one didn't go through.
 */
export function useGroupActions() {
  const boardId = useBoardId()
  const { publish } = useChannel(boardId)
  const dispatch = useBoardCardsDispatch()
  const { settings } = useBoardSettings()
  const isAiNaming = settings.dragAndDrop.subsettings.aiNaming.enabled
  const [problem, setProblem] = useState<GroupingProblem>()

  useEffect(() => {
    if (!problem) return
    const timeout = setTimeout(() => setProblem(undefined), PROBLEM_SHOWN_MS)
    return () => clearTimeout(timeout)
  }, [problem])

  const share = (...changes: BoardCardsReducerAction[]) => {
    for (const change of changes) dispatch(change)
    publish(
      changes.map(({ type, ...payload }) => ({ data: { type, payload } })),
    ).catch(() => reportIssue('grouping_share_failed'))
  }

  const setNaming = (groupId: string, isGeneratingLabel: boolean) =>
    dispatch({
      type: BoardCardsMessageType.UPDATE_CARD_GROUP,
      groupId,
      patch: { isGeneratingLabel },
    })

  const shareName = (groupId: string, label: string) =>
    share({
      type: BoardCardsMessageType.UPDATE_CARD_GROUP,
      groupId,
      patch: { label },
    })

  // Only a group just made: later ones have a name, given or not.
  const nameWithAi = async ({ id, cardIds }: CardGroupState) => {
    if (!isAiNaming || cardIds.length > 2) return
    setNaming(id, true)
    try {
      const named = await saveJson('/api/card-group/name', 'POST', {
        cardGroupId: id,
      })
      if (named.label) shareName(id, named.label)
    } catch {
      reportIssue('save_failed', { source: 'AiGroupName' })
    }
    setNaming(id, false)
  }

  // The group goes out whole, for whoever hasn't heard of it yet, but only the
  // cards this moved: someone may have taken another one out since.
  const shareGroup = (
    { group, ended }: { group: CardGroupState; ended?: EndedGroup },
    movedCardIds: string[],
    places?: Places,
  ) => {
    share(
      {
        type: BoardCardsMessageType.CREATE_CARD_GROUP,
        group,
        cardIds: movedCardIds,
      },
      ...toDeletions(ended),
      ...toMoves(places),
    )
  }

  const perform = async <T>(
    change: () => Promise<T | undefined>,
    onSaved: (saved: T) => void,
  ): Promise<GroupingOutcome> => {
    setProblem(undefined)
    let outcome: GroupingOutcome = 'saved'
    try {
      const saved = await change()
      if (saved) onSaved(saved)
      else outcome = 'changed'
    } catch {
      reportIssue('save_failed', { source: 'Grouping' })
      outcome = 'failed'
    }
    if (outcome !== 'saved') setProblem(outcome)
    return outcome
  }

  return {
    problem,

    /** Puts a card together with the one it was dropped on. */
    groupCards: (params: Omit<GroupCardsParams, 'boardId'>) =>
      perform(
        () => groupCards({ boardId, ...params }),
        saved => {
          const movedCardIds = [params.cardId, params.targetCardId]
          shareGroup(saved, movedCardIds, params.places)
          if (!params.label) void nameWithAi(saved.group)
        },
      ),

    joinGroup: (params: Omit<JoinCardGroupParams, 'boardId'>) =>
      perform(
        () => joinCardGroup({ boardId, ...params }),
        ({ group, ended }) => {
          // Not the whole group: that could undo a name being given right now.
          share(
            {
              type: BoardCardsMessageType.ADD_CARD_TO_GROUP,
              cardId: params.cardId,
              groupId: group.id,
            },
            ...toDeletions(ended),
            ...toMoves(params.places),
          )
        },
      ),

    /** The card goes back to the column it came from. */
    leaveGroup: (params: Omit<LeaveCardGroupParams, 'boardId'>) =>
      perform(
        () => leaveCardGroup({ boardId, ...params }),
        ({ isEnded, restoredCards }) => {
          const groupId = params.fromGroupId
          share(
            isEnded
              ? {
                  type: BoardCardsMessageType.DELETE_CARD_GROUP,
                  groupId,
                  restoredCards,
                }
              : {
                  type: BoardCardsMessageType.REMOVE_CARD_FROM_GROUP,
                  groupId,
                  ...restoredCards[0],
                },
            ...toMoves(params.places),
          )
        },
      ),

    mergeGroups: (params: Omit<MergeCardGroupsParams, 'boardId'>) =>
      perform(
        () => mergeCardGroups({ boardId, ...params }),
        saved => shareGroup(saved, saved.movedCardIds),
      ),

    /** Rejects if it can't be saved: see `useSave`, which keeps what was typed. */
    renameGroup: async (groupId: string, label: string) => {
      await editCardGroup({ cardGroupId: groupId, label })
      shareName(groupId, label)
    },
  }
}
