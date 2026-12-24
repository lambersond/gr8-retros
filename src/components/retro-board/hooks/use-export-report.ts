import { useCallback } from 'react'
import {
  calculateStatsForPDF,
  formatColumnDataForPDF,
} from '@/components/pdf-views/utils'
import { useModals } from '@/hooks/use-modals'
import {
  useBoardPermissions,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'
import { useBoardCards } from '@/providers/retro-board/cards'
import { useBoardColumns } from '@/providers/retro-board/columns'

/** Opens a preview of the report, built from the board as it is right then. */
export function useExportReport() {
  const { openModal } = useModals()
  const { isClaimed } = useBoardSettings()
  const { user } = useBoardPermissions()
  const { columns } = useBoardColumns()
  const boardCards = useBoardCards()

  const exportReport = useCallback(() => {
    openModal('PDFPreviewerModal', {
      title: 'Export Report Details',
      type: 'ReportDetails',
      columns: formatColumnDataForPDF(boardCards, columns),
      stats: calculateStatsForPDF(boardCards),
    })
  }, [boardCards, columns, openModal])

  return { canExport: !isClaimed || user.hasFacilitator, exportReport }
}
