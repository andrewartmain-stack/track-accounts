import { getRequestStatusMeta } from '../../lib/statusMeta'
import { REQUEST_STATUSES, type RequestStatus } from '../../types'

type RequestStatusSelectProps = {
  label: string
  status: RequestStatus
  readOnly?: boolean
  onChange: (status: RequestStatus) => void
}

function RequestStatusSelect({ label, status, readOnly = false, onChange }: RequestStatusSelectProps) {
  const meta = getRequestStatusMeta(status)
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
          onChange={(event) => onChange(event.target.value as RequestStatus)}
        >
          {REQUEST_STATUSES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )}
    </span>
  )
}

export default RequestStatusSelect
