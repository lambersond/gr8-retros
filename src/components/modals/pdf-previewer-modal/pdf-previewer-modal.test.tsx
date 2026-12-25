import { renderWithModalProvider, screen } from '@test-utils'
import { PDFPreviewerModal } from './pdf-previewer-modal'
import type { ReportDetailsStats } from '@/components/pdf-views/report-details'

jest.mock('./pdf-report', () => {
  throw new Error('offline')
})

describe('components/modals/pdf-previewer-modal', () => {
  it('says so when what makes the report cannot be fetched', async () => {
    renderWithModalProvider(
      <PDFPreviewerModal
        type='ReportDetails'
        columns={[]}
        stats={{} as ReportDetailsStats}
      />,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The report could not be loaded.',
    )
  })
})
