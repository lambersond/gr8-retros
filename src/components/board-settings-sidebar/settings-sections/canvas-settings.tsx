import { PaymentTierBadge } from '@/components/badges'
import { Checkbox } from '@/components/common'
import {
  SettingsToggle,
  SubsettingsContainer,
} from '@/components/settings-toggle'
import { PaymentTier } from '@/enums'
import {
  useBoardSettings,
  useBoardSettingsActions,
} from '@/providers/retro-board/board-settings'
import { includesCanvas } from '@/utils/canvas/plan'

export function CanvasSettings() {
  const { updateBoardSetting } = useBoardSettingsActions()
  const {
    boardTier,
    settings: { canvas: setting, cardAuthoring },
  } = useBoardSettings()
  const { anonymous } = setting.subsettings

  const isUnlocked = includesCanvas(boardTier)
  const isEnabled = isUnlocked && setting.enabled

  return (
    <SettingsToggle
      title={setting.title}
      Icon={setting.icon}
      canEdit={setting.canEdit}
      isEnabled={isEnabled}
      isUnlocked={isUnlocked}
      hint={
        <span className='text-sm text-text-primary flex items-center gap-1'>
          Upgrade to{' '}
          <PaymentTierBadge tier={PaymentTier.SUPPORTER} redirectToPlans /> for
          the board canvas
        </span>
      }
      onToggle={updateBoardSetting(setting.key, !setting.enabled)}
    >
      <SubsettingsContainer show={isEnabled}>
        <Checkbox
          checked={anonymous.enabled}
          label={anonymous.title}
          size='sm'
          disabled={!isEnabled || !anonymous.canEdit}
          onChange={updateBoardSetting(anonymous.key, !anonymous.enabled)}
        />
        {/* The board's own setting, so the names are the same in both views. */}
        <Checkbox
          checked={cardAuthoring.enabled}
          label={cardAuthoring.title}
          size='sm'
          disabled={!isEnabled || !cardAuthoring.canEdit}
          onChange={updateBoardSetting(
            cardAuthoring.key,
            !cardAuthoring.enabled,
          )}
        />
      </SubsettingsContainer>
    </SettingsToggle>
  )
}
