import clsx from 'clsx'
import { Info, Plus } from 'lucide-react'
import { IconButton, Tooltip } from '../../../common'
import { GroupingProblemMessage } from '../../grouping-problem-message'
import { useColumn } from '../../hooks/use-column'
import { useColumnDragDrop } from '../../hooks/use-column-drag-drop'
import { getColumnColors } from '../utils'
import {
  Card,
  CardGroup,
  CardGroupVoting,
  ReflectingStack,
} from '@/components/card'
import { GuidedPhase, VotingState } from '@/enums'
import { useBoardControlsState } from '@/providers/retro-board/controls'
import type { ColumnProps } from './types'

export function Column({ type, columnConfig }: Readonly<ColumnProps>) {
  const { items, handleAddCard, user } = useColumn(
    type,
    columnConfig?.tagline ?? 'Add Card Content',
    columnConfig?.placeholder ?? 'Enter card content...',
  )
  const label = [columnConfig.emoji, columnConfig.label]
    .filter(Boolean)
    .join(' ')

  const {
    isVoteOpen,
    isVotingIdle,
    votingResults,
    guidedReflect,
    mayBeReflecting,
  } = useBoardControlsState(s => ({
    isVoteOpen: s.boardControls.voting.state === VotingState.OPEN,
    isVotingIdle: s.boardControls.voting.state === VotingState.IDLE,
    votingResults: s.boardControls.voting.results,
    guidedReflect:
      !!s.boardControls.guided?.isActive &&
      s.boardControls.guided.phase === GuidedPhase.REFLECT,
    mayBeReflecting: s.mayBeReflecting,
  }))

  // In the guided Reflect phase, only the current user's own cards are shown
  // (at the top); everyone else's are collapsed into a single hidden stack.
  const isOthersCard = (item: (typeof items)[number]) =>
    item.kind === 'card' && item.data.creatorId !== user.id
  const ownItems = guidedReflect
    ? items.filter(item => !isOthersCard(item))
    : items
  const hiddenReflectionCount = guidedReflect
    ? items.length - ownItems.length
    : 0

  const {
    dropState,
    problem,
    bodyRef,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleRemoveFromGroup,
  } = useColumnDragDrop(type)

  const isOverInsert = dropState?.type === 'insert' && dropState.colId === type

  return (
    <summary
      className={clsx(
        'column-colors flex flex-col min-h-0 h-full rounded-lg border-2 border-(--column-border) bg-(--column-bg) relative',
        isOverInsert && 'ring-2 ring-primary',
      )}
      style={getColumnColors(columnConfig)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <p className='text-xl tracking-tight font-semibold w-full text-left wrap-anywhere p-3 pr-10 rounded-t-md bg-(--column-title-bg) text-(--column-title-text)'>
        {label}
      </p>
      <div className='absolute top-1 right-1'>
        {isVotingIdle ? (
          <IconButton
            icon={Plus}
            tooltip='Add Card'
            size='xl'
            intent='text-primary'
            onClick={handleAddCard}
          />
        ) : (
          <Tooltip
            title='Cards cannot be added while voting is in progress'
            placement='bottom'
            asChild
          >
            <Info className='size-7 p-1 text-text-tertiary' />
          </Tooltip>
        )}
      </div>
      {problem && (
        <div className='px-3 pt-3'>
          <GroupingProblemMessage problem={problem} />
        </div>
      )}
      <div
        ref={bodyRef}
        className='flex-1 min-h-0 flex flex-col gap-3 p-3 overflow-y-auto scrollbar-thin scrollbar-thumb-rounded scrollbar-thumb-gray-700/10 scrollbar-track-transparent'
      >
        {isOverInsert && dropState.index === 0 && <InsertionLine />}

        {ownItems.map((item, i: number) => (
          <div
            key={`${item.kind}-${item.data.id}`}
            className={clsx(mayBeReflecting && isOthersCard(item) && 'veiled')}
          >
            {item.kind === 'card' && (
              <Card
                canEdit={item.data.creatorId === user?.id}
                upvotes={item.data.upvotedBy.length}
                isUpvoted={item.data.upvotedBy.includes(user?.id ?? '')}
                column={item.data.column}
                id={item.data.id}
                currentUserId={user?.id}
                creatorId={item.data.creatorId}
                isDiscussed={item.data.isDiscussed}
                createdBy={item.data.createdBy}
                content={item.data.content}
                actionItems={item.data.actionItems}
                comments={item.data.comments}
                isMergeTarget={
                  dropState?.type === 'merge' &&
                  dropState.targetId === item.data.id
                }
              />
            )}
            {item.kind === 'group' && isVoteOpen && (
              <CardGroupVoting group={item.data} />
            )}
            {item.kind === 'group' && !isVoteOpen && (
              <CardGroup
                group={item.data}
                currentUserId={user?.id}
                isMergeTarget={
                  dropState?.type === 'merge' &&
                  dropState.targetId === item.data.id
                }
                onRemoveCard={handleRemoveFromGroup}
                votes={votingResults[item.data.id]?.length}
              />
            )}
            {isOverInsert && dropState.index === i + 1 && <InsertionLine />}
          </div>
        ))}
        {hiddenReflectionCount > 0 && (
          <ReflectingStack count={hiddenReflectionCount} />
        )}
      </div>
    </summary>
  )
}

function InsertionLine() {
  return (
    <div className='relative h-0.5 rounded-full bg-primary my-1 shrink-0'>
      <div className='absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-primary' />
      <div className='absolute -right-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-primary' />
    </div>
  )
}
