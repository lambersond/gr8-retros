import { useId, useRef, useState } from 'react'
import { Check, Copy, Smartphone, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { IconButton } from '@/components/common'
import { useBoardId } from '@/hooks/use-board-id'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { phoneNotesPath } from '@/utils/canvas/canvas-url'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'

/**
 * Opens a code that everyone in the room can scan to add notes. The canvas can
 * still be used while it is there.
 */
export function AddFromPhone() {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { private: privacy } = useBoardSettings().settings
  const isMembersOnly =
    privacy.enabled && !privacy.subsettings.openAccess.enabled

  const { host, origin } = globalThis.location
  const path = phoneNotesPath(useBoardId())

  const close = () => {
    setIsOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <div className='max-sm:hidden'>
      <button
        type='button'
        ref={buttonRef}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen(!isOpen)}
        className='flex items-center gap-1.5 rounded-md border border-border-dark px-3 py-1.5 text-sm font-semibold text-text-primary cursor-pointer hover:bg-text-primary/10'
      >
        <Smartphone aria-hidden className='size-4' />
        Add from phone
      </button>
      {isOpen && (
        <section
          id={id}
          aria-label='Add notes from a phone'
          className='absolute right-3 bottom-3 z-10 flex w-88 flex-col gap-2 rounded-lg border border-border-light bg-paper p-3 text-sm text-text-primary shadow-lg'
        >
          <div className='flex items-start justify-between gap-2'>
            <p>Scan this with your phone. What you send shows up here.</p>
            <IconButton icon={X} tooltip='Close' onClick={close} />
          </div>
          {/* Black on white in dark mode too, or some phones can't read it. */}
          <QRCodeSVG
            value={origin + path}
            title='Code for the page to add notes on'
            marginSize={4}
            className='h-auto max-h-[40vh] w-full rounded-md bg-white'
          />
          <div className='flex items-start justify-between gap-2'>
            <p className='wrap-anywhere text-text-secondary'>{host + path}</p>
            <IconButton
              icon={Copy}
              actionIcon={Check}
              tooltip='Copy link'
              onClick={() => void copyTextToClipboard(origin + path)}
            />
          </div>
          {isMembersOnly && (
            <p className='text-text-secondary'>
              Only members of this board can use it, once they sign in.
            </p>
          )}
        </section>
      )}
    </div>
  )
}
