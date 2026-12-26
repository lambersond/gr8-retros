import { useState } from 'react'
import { isComposing } from '../is-composing'
import { useEditableName } from './use-editable-name'
import { SaveFailedMessage } from '@/components/save-failed-message'
import type { EditableNameProps } from './types'

// Text until it is clicked: a text box that is always there would get in the
// way of dragging a group by its title, or the canvas by that of a quadrant.
export function EditableName({
  name,
  label,
  maxLength,
  className,
  onRename,
}: Readonly<EditableNameProps>) {
  const { draft, hasFailed, edit, change, finish, cancel } = useEditableName(
    name,
    onRename,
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
        className={`${className} min-w-0 cursor-text truncate rounded px-1 text-left hover:bg-text-primary/10`}
      >
        {name}
      </button>
    )
  }

  return (
    <>
      <input
        autoFocus
        aria-label={label}
        maxLength={maxLength}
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
        className={`${className} nodrag nopan min-w-0 rounded bg-paper px-1 select-text`}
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
