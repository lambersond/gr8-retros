import { PaymentTierBadge } from '@/components/badges'
import { SettingsToggle } from '@/components/settings-toggle'
import { PaymentTier } from '@/enums'
import {
  useBoardSettings,
  useBoardSettingsActions,
} from '@/providers/retro-board/board-settings'
import { includesGuidedRetros } from '@/utils/guided-retros'

export function GuidedModeSettings() {
  const { updateBoardSetting } = useBoardSettingsActions()
  const {
    boardTier,
    settings: { guidedMode: setting },
  } = useBoardSettings()

  const isUnlocked = includesGuidedRetros(boardTier)

  return (
    <SettingsToggle
      title={setting.title}
      Icon={setting.icon}
      canEdit={setting.canEdit}
      isEnabled={isUnlocked && setting.enabled}
      isUnlocked={isUnlocked}
      hint={
        <span className='text-sm text-text-primary flex items-center gap-1'>
          Upgrade to{' '}
          <PaymentTierBadge tier={PaymentTier.SUPPORTER} redirectToPlans /> for
          unlimited guided retros
        </span>
      }
      onToggle={updateBoardSetting(setting.key, !setting.enabled)}
    />
  )
}
