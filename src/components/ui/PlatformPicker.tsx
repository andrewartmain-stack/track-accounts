import { Check } from '@phosphor-icons/react'
import { PLATFORMS, type Platform } from '../../types'
import PlatformIcon from './PlatformIcon'

type PlatformPickerProps = {
  selected: Platform[]
  onToggle: (platform: Platform) => void
  required?: boolean
}

function PlatformPicker({ selected, onToggle, required = false }: PlatformPickerProps) {
  return (
    <div className="field">
      <span className="field-label-static">
        Platforms to apply for
        {required && <span className="required-mark"> *</span>}
      </span>
      <div className="platform-picker" role="group" aria-label="Platforms to apply for">
        {PLATFORMS.map((platform) => {
          const isActive = selected.includes(platform)
          return (
            <button
              key={platform}
              type="button"
              className={`platform-option ${isActive ? 'platform-option-active' : ''}`}
              aria-pressed={isActive}
              aria-label={platform}
              onClick={() => onToggle(platform)}
            >
              <PlatformIcon platform={platform} size={22} />
              {isActive && <Check size={14} weight="bold" />}
            </button>
          )
        })}
      </div>
      <p className="field-helper">
        {selected.length === 0
          ? 'Select at least one platform.'
          : `Applying to ${selected.length} platform${selected.length > 1 ? 's' : ''}: ${selected.join(', ')}`}
      </p>
    </div>
  )
}

export default PlatformPicker
