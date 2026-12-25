import { PDFPreviewer } from '@/components/pdf-previewer'
import { ReportDetailsDocument } from '@/components/pdf-views'
import type { ReportDetailsModalProps } from './types'

export function PDFReport({
  columns,
  stats,
  summary,
  sessionData,
}: Readonly<ReportDetailsModalProps>) {
  return (
    <PDFPreviewer width='100%' height='100%'>
      <ReportDetailsDocument
        columns={columns}
        stats={stats}
        summary={summary}
        sessionData={sessionData}
      />
    </PDFPreviewer>
  )
}
