import { useMemo, useState } from 'react'
import type { RequestItem, RequestStatus } from '../types'
import RequestStatusSelect from './ui/RequestStatusSelect'
import PlatformIcon from './ui/PlatformIcon'

type RequestListProps = {
  requests: RequestItem[]
  searchQuery: string
  readOnly?: boolean
  onStatusChange: (requestId: string, status: RequestStatus) => void
}

const FILTERS = ['All', 'Open', 'In Progress', 'Resolved'] as const
type Filter = (typeof FILTERS)[number]

function RequestList({ requests, searchQuery, readOnly = false, onStatusChange }: RequestListProps) {
  const [filter, setFilter] = useState<Filter>('All')

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return requests.filter((request) => {
      const matchesFilter = filter === 'All' || request.status === filter
      if (!matchesFilter) return false
      if (!query) return true
      return [request.type, request.courierName, request.platform, request.notes]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(query))
    })
  }, [requests, filter, searchQuery])

  return (
    <div className="stack-card">
      <div className="table-head">
        <h3>Upcoming requests</h3>
        <span>{filtered.length} of {requests.length}</span>
      </div>

      <div className="tab-pills" role="tablist" aria-label="Filter requests by status">
        {FILTERS.map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={filter === option}
            className={`tab-pill ${filter === option ? 'tab-pill-active' : ''}`}
            onClick={() => setFilter(option)}
          >
            {option}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p>No matching support requests.</p>
          <p className="muted">Try a different filter or search term.</p>
        </div>
      ) : (
        <div className="stack-list">
          {filtered.map((request) => (
            <article key={request.id} className="request-item">
              <div className="request-item-main">
                <p className="request-title">{request.type}</p>
                <p className="request-meta">
                  {request.courierName}
                  {request.platform && (
                    <>
                      {' • '}
                      <PlatformIcon platform={request.platform} size={16} />
                    </>
                  )}
                </p>
                {request.notes && <p className="request-notes">{request.notes}</p>}
                {request.attachmentPreview && (
                  <a
                    className="request-attachment"
                    href={request.attachmentPreview}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img src={request.attachmentPreview} alt="Request attachment" />
                  </a>
                )}
              </div>
              <div className="request-item-actions">
                <RequestStatusSelect
                  label={`Update status for ${request.type} — ${request.courierName}`}
                  status={request.status}
                  readOnly={readOnly}
                  onChange={(status) => onStatusChange(request.id, status)}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default RequestList
