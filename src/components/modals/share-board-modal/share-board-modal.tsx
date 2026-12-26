import { useRef } from 'react'
import { ImageDown, Link2, PanelLeft, UserPlus } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import { CopyButton } from './copy-button'
import { copyPictureToClipboard } from './copy-picture-to-clipboard'
import { Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'
import type { ShareBoardModalProps } from './types'

// Large enough to stay sharp on a slide. It is shown as large as there is room.
const PICTURE_SIZE = 1024

/** The ways to get other people onto this board. */
export function ShareBoardModal({
  open = true,
  boardUrl,
  inviteUrl,
  phoneUrl,
  isMembersOnly,
  onShowPhonePanel,
}: Readonly<ShareBoardModalProps>) {
  const { closeModal } = useModals()
  const pictureRef = useRef<HTMLCanvasElement>(null)
  const onClose = () => closeModal('ShareBoardModal')

  return (
    <Modal title='Share this board' isOpen={open} onClose={onClose}>
      <div className='flex flex-col gap-3 text-sm text-text-primary'>
        <div className='flex flex-wrap gap-2'>
          {inviteUrl && (
            <CopyButton
              icon={UserPlus}
              isPrimary
              autoFocus
              onCopy={() => copyTextToClipboard(inviteUrl)}
            >
              Copy invite link
            </CopyButton>
          )}
          <CopyButton
            icon={Link2}
            isPrimary={!inviteUrl}
            autoFocus={!inviteUrl}
            onCopy={() => copyTextToClipboard(boardUrl)}
          >
            {inviteUrl ? 'Copy board link' : 'Copy link'}
          </CopyButton>
        </div>
        <p className='wrap-anywhere text-text-secondary'>{boardUrl}</p>
        {/* Black on white in dark mode too, or some phones can't read it. */}
        <QRCodeCanvas
          ref={pictureRef}
          value={phoneUrl ?? boardUrl}
          title={phoneUrl ? 'Code to add notes' : 'Code to open the board'}
          size={PICTURE_SIZE}
          marginSize={4}
          className='mx-auto max-h-[50dvh] max-w-full rounded-md'
          style={{ width: 'auto', height: 'auto' }}
        />
        <p className='text-center'>
          {phoneUrl
            ? 'Scan this to add notes from a phone.'
            : 'Scan this to open the board on a phone.'}
          {isMembersOnly &&
            ' Only members of this board can use it, once they sign in.'}
        </p>
        <div className='flex flex-wrap gap-2'>
          <CopyButton
            icon={ImageDown}
            onCopy={async () =>
              !!pictureRef.current && copyPictureToClipboard(pictureRef.current)
            }
          >
            Copy code as a picture
          </CopyButton>
          {onShowPhonePanel && (
            <button
              type='button'
              onClick={() => {
                onClose()
                onShowPhonePanel()
              }}
              className='flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border-dark px-4 py-2 font-semibold whitespace-nowrap hover:bg-text-primary/10 max-sm:hidden'
            >
              <PanelLeft aria-hidden className='size-4 shrink-0' />
              Keep it beside the canvas
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
