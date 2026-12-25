import { Check, Copy, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { IconButton } from '@/components/common'
import { useBoardId } from '@/hooks/use-board-id'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { phoneNotesPath } from '@/utils/canvas/canvas-url'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'

/**
 * A code that everyone in the room can scan to add notes. Beside the canvas and
 * not on top of it, as it stays there while people add and group notes.
 */
export function PhonePanel({
  id,
  onClose,
}: Readonly<{ id: string; onClose: () => void }>) {
  const { private: privacy } = useBoardSettings().settings
  const isMembersOnly =
    privacy.enabled && !privacy.subsettings.openAccess.enabled

  const { host, origin } = globalThis.location
  const path = phoneNotesPath(useBoardId())

  return (
    <section
      id={id}
      aria-label='Add notes from a phone'
      className='flex w-72 shrink-0 flex-col gap-2 overflow-y-auto border-r border-border-light bg-paper p-3 text-sm text-text-primary max-sm:hidden 2xl:w-96'
    >
      <div className='flex items-start justify-between gap-2'>
        <p>Scan this with your phone. What you send shows up here.</p>
        <IconButton icon={X} tooltip='Close' onClick={onClose} />
      </div>
      {/* Black on white in dark mode too, or some phones can't read it. */}
      <QRCodeSVG
        value={origin + path}
        title='Code for the page to add notes on'
        marginSize={4}
        className='h-auto max-h-[45vh] w-full shrink-0 rounded-md bg-white'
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
  )
}
