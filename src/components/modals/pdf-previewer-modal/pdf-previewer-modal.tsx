import { lazy, Suspense } from 'react'
import { CircularLoader, Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import type { PDFPreviewModalProps } from './types'

function ReportNotLoaded() {
  return (
    <p role='alert' className='p-4 text-center text-text-primary'>
      The report could not be loaded. Reload the page and try again.
    </p>
  )
}

// What makes the PDF is by far the largest file in the app. When it can't be
// fetched, only the report is missing and not the whole board.
const PDFReport = lazy(() =>
  import('./pdf-report').then(
    report => ({ default: report.PDFReport }),
    () => ({ default: ReportNotLoaded }),
  ),
)

export function PDFPreviewerModal({
  open = true,
  title = 'PDF Preview',
  ...report
}: Readonly<PDFPreviewModalProps>) {
  const { closeModal } = useModals()

  const onClose = () => {
    closeModal('PDFPreviewerModal')
  }

  if (!open) {
    return
  }

  return (
    <Modal
      title={title}
      isOpen={open}
      onClose={onClose}
      fullScreen
      disableContainerStyles
    >
      <Suspense
        fallback={<CircularLoader label='Loading Preview' fullscreen />}
      >
        <PDFReport {...report} />
      </Suspense>
    </Modal>
  )
}
