import { useState } from 'react'
import { isComposing } from '../is-composing'
import { useGroupName } from './use-group-name'
import { SaveFailedMessage } from '@/components/save-failed-message'
import { useGroupActions } from '@/providers/retro-board/cards'

const LOOK = 'h-7 min-w-0 flex-1 rounded px-1 text-base font-semibold'

// Text until it is clicked: a text box that is always there would get in the
// way of dragging the group by its title.
export function GroupName({
  groupId,
  name,
}: Readonly<{ groupId: string; name: string }>) {
  const { renameGroup } = useGroupActions()
  const { draft, hasFailed, edit, change, finish, cancel } = useGroupName(
    name,
    typed => renameGroup(groupId, typed),
  )

  // Back to the name after Enter or Escape, but not after clicking elsewhere.
  const [isByKey, setIsByKey] = useState(false)

  if (draft === undefined) {
    return (
      <button
        type='button'
        autoFocus={isByKey}
        title='Rename'
        onClick={edit}
        className={`${LOOK} cursor-text truncate text-left hover:bg-text-primary/10`}
      >
        {name}
      </button>
    )
  }

  return (
    <>
      <input
        autoFocus
        aria-label='Group name'
        maxLength={64}
        value={draft}
        onFocus={e => e.target.select()}
        onChange={e => change(e.target.value)}
        onBlur={() => {
          setIsByKey(false)
          finish()
        }}
        onKeyDown={e => {
          if (isComposing(e)) return
          setIsByKey(e.key === 'Enter' || e.key === 'Escape')
          if (e.key === 'Enter') {
            // Or the same press would click the name, once that has the focus.
            e.preventDefault()
            finish()
          }
          if (e.key === 'Escape') cancel()
        }}
        className={`${LOOK} nodrag nopan bg-paper select-text`}
      />
      {hasFailed && (
        // On two short lines, so what was typed can still be read beside it.
        <div className='w-20 shrink-0 [&>*]:text-xs [&>*]:leading-tight'>
          <SaveFailedMessage />
        </div>
      )}
    </>
  )
}
