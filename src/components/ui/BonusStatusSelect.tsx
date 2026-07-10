import { getBonusStatusMeta } from '../../lib/statusMeta'
import { BONUS_STATUSES, type BonusStatus } from '../../types'

type BonusStatusSelectProps = {
  label: string
  status: BonusStatus
  readOnly?: boolean
  onChange: (status: BonusStatus) => void
}

function BonusStatusSelect({ label, status, readOnly = false, onChange }: BonusStatusSelectProps) {
  const meta = getBonusStatusMeta(status)
  const Icon = meta.Icon

  return (
    <span className={`request-status-select status-select-${meta.tone}`}>
      <Icon size={14} weight="bold" aria-hidden="true" />
      {readOnly ? (
        meta.label
      ) : (
        <select
          className="status-select"
          aria-label={label}
          value={status}
          onChange={(event) => onChange(event.target.value as BonusStatus)}
        >
          {BONUS_STATUSES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )}
    </span>
  )
}

export default BonusStatusSelect
