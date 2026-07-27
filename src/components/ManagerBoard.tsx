import { useMemo, useState } from 'react'
import { ArrowsLeftRight, CaretDown, CaretRight, Check, ChatCircleText, MapPin, Trash, UserCirclePlus, X } from '@phosphor-icons/react'
import type { Courier, Platform, PlatformStatus, Referral } from '../types'
import { PLATFORM_STATUSES } from '../types'
import { getPlatformStatusMeta } from '../lib/statusMeta'
import PlatformIcon from './ui/PlatformIcon'

type BoardViewMode = 'accounts' | 'couriers'

type BoardCard = {
  courierId: string
  courierName: string
  email: string
  phone: string
  city?: string
  documentPreview?: string
  notesCount?: number
  referrerName?: string
  platform: Platform
  status: PlatformStatus
  accountId?: string
  transferRequired?: boolean
}

type ManagerBoardProps = {
  couriers: Courier[]
  referrals: Referral[]
  loading?: boolean
  searchQuery: string
  readOnly?: boolean
  onStatusChange: (courierId: string, platform: Platform, status: PlatformStatus) => void
  onOpenCourier: (courierId: string) => void
  onRemovePlatform: (courierId: string, platform: Platform) => void
  onTransferRequiredChange: (courierId: string, platform: Platform, transferRequired: boolean) => void
}

type CourierRow = {
  courierId: string
  courierName: string
  email: string
  phone: string
  city?: string
  documentPreview?: string
  notesCount?: number
  referrerName?: string
  platforms: Partial<Record<Platform, BoardCard>>
}

function ManagerBoard({
  couriers,
  referrals,
  loading = false,
  searchQuery,
  readOnly = false,
  onStatusChange,
  onOpenCourier,
  onRemovePlatform,
  onTransferRequiredChange,
}: ManagerBoardProps) {
  const [dragOverColumn, setDragOverColumn] = useState<PlatformStatus | null>(null)
  const [confirmingRemove, setConfirmingRemove] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<BoardViewMode>('accounts')
  const [expandedCourierId, setExpandedCourierId] = useState<string | null>(null)

  const referrerByCourier = useMemo(() => {
    const map = new Map<string, string>()
    for (const referral of referrals) map.set(referral.referredCourierId, referral.referrerName)
    return map
  }, [referrals])

  const cards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const result: BoardCard[] = []
    for (const courier of couriers) {
      if (query) {
        const matches = [courier.name, courier.email, courier.phone, courier.city]
          .filter(Boolean)
          .some((field) => field!.toLowerCase().includes(query))
        if (!matches) continue
      }
      for (const entry of courier.platforms) {
        result.push({
          courierId: courier.id,
          courierName: courier.name,
          email: courier.email,
          phone: courier.phone,
          city: courier.city,
          documentPreview: courier.documentPreview,
          notesCount: courier.notesCount,
          referrerName: referrerByCourier.get(courier.id),
          platform: entry.platform,
          status: entry.status,
          accountId: entry.accountId,
          transferRequired: entry.transferRequired,
        })
      }
    }
    return result
  }, [couriers, searchQuery, referrerByCourier])

  const columns = useMemo(
    () =>
      PLATFORM_STATUSES.map((status) => ({
        status,
        cards: cards.filter((card) => card.status === status),
      })),
    [cards],
  )

  const courierRows = useMemo(() => {
    const rows = new Map<string, CourierRow>()

    for (const card of cards) {
      const existing = rows.get(card.courierId)
      if (existing) {
        existing.platforms[card.platform] = card
      } else {
        rows.set(card.courierId, {
          courierId: card.courierId,
          courierName: card.courierName,
          email: card.email,
          phone: card.phone,
          city: card.city,
          documentPreview: card.documentPreview,
          notesCount: card.notesCount,
          referrerName: card.referrerName,
          platforms: {
            [card.platform]: card,
          },
        })
      }
    }

    return Array.from(rows.values()).sort((left, right) => left.courierName.localeCompare(right.courierName))
  }, [cards])

  const handleDrop = (event: React.DragEvent<HTMLDivElement>, status: PlatformStatus) => {
    event.preventDefault()
    setDragOverColumn(null)
    if (readOnly) return
    const raw = event.dataTransfer.getData('text/plain')
    if (!raw) return
    const { courierId, platform } = JSON.parse(raw) as { courierId: string; platform: Platform }
    onStatusChange(courierId, platform, status)
  }

  const renderCard = (card: BoardCard, columnMeta: ReturnType<typeof getPlatformStatusMeta>) => {
    const cardKey = `${card.courierId}-${card.platform}`
    const confirming = confirmingRemove === cardKey

    return (
      <div
        key={cardKey}
        className="kanban-card"
        role="button"
        tabIndex={0}
        draggable={!readOnly}
        onClick={() => onOpenCourier(card.courierId)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') onOpenCourier(card.courierId)
        }}
        onDragStart={(event) => {
          if (readOnly) return
          event.dataTransfer.setData(
            'text/plain',
            JSON.stringify({ courierId: card.courierId, platform: card.platform }),
          )
          event.dataTransfer.effectAllowed = 'move'
        }}
      >
        <div className="kanban-card-top">
          {card.documentPreview ? (
            <img className="avatar avatar-sm avatar-image" src={card.documentPreview} alt="" />
          ) : (
            <div className="avatar avatar-sm">{card.courierName.charAt(0)}</div>
          )}
          <div className="kanban-card-info">
            <strong>{card.courierName}</strong>
            <p className="muted">{card.email}</p>
          </div>
          {!readOnly && !confirming && (
            <button
              type="button"
              className="icon-button kanban-card-remove"
              aria-label={`Remove ${card.platform} from ${card.courierName}`}
              onClick={(event) => {
                event.stopPropagation()
                setConfirmingRemove(cardKey)
              }}
            >
              <Trash size={13} />
            </button>
          )}
        </div>

        {(card.city ||
          card.notesCount ||
          card.referrerName ||
          (card.status === 'Not Applied' && (card.transferRequired || !readOnly))) && (
            <div className="kanban-card-meta">
              {card.city && (
                <span className="kanban-card-chip">
                  <MapPin size={10} weight="bold" aria-hidden="true" /> {card.city}
                </span>
              )}
              {Boolean(card.notesCount) && (
                <span className="kanban-card-chip" title={`${card.notesCount} note${card.notesCount === 1 ? '' : 's'}`}>
                  <ChatCircleText size={10} weight="bold" aria-hidden="true" /> {card.notesCount}
                </span>
              )}
              {card.referrerName && (
                <span className="kanban-card-chip" title={`Referred by ${card.referrerName}`}>
                  <UserCirclePlus size={10} weight="bold" aria-hidden="true" /> {card.referrerName}
                </span>
              )}
              {card.status === 'Not Applied' &&
                (readOnly ? (
                  card.transferRequired && (
                    <span className="kanban-card-chip kanban-card-chip-info">
                      <ArrowsLeftRight size={10} weight="bold" aria-hidden="true" /> Transfer required
                    </span>
                  )
                ) : (
                  <button
                    type="button"
                    className={`kanban-card-chip kanban-card-chip-toggle ${card.transferRequired ? 'kanban-card-chip-info' : ''}`}
                    aria-pressed={Boolean(card.transferRequired)}
                    onClick={(event) => {
                      event.stopPropagation()
                      onTransferRequiredChange(card.courierId, card.platform, !card.transferRequired)
                    }}
                  >
                    <ArrowsLeftRight size={10} weight="bold" aria-hidden="true" /> Transfer required
                  </button>
                ))}
            </div>
          )}

        {confirming ? (
          <div className="kanban-card-confirm">
            <span className="field-error">Remove {card.platform}?</span>
            <div className="kanban-card-confirm-actions">
              <button
                type="button"
                className="icon-button"
                aria-label="Cancel"
                onClick={(event) => {
                  event.stopPropagation()
                  setConfirmingRemove(null)
                }}
              >
                <X size={13} />
              </button>
              <button
                type="button"
                className="icon-button kanban-card-remove-confirm"
                aria-label={`Confirm remove ${card.platform}`}
                onClick={(event) => {
                  event.stopPropagation()
                  onRemovePlatform(card.courierId, card.platform)
                  setConfirmingRemove(null)
                }}
              >
                <Check size={13} />
              </button>
            </div>
          </div>
        ) : (
          <div className="kanban-card-footer">
            <span className="kanban-card-platform">
              <PlatformIcon platform={card.platform} size={18} />
              {card.accountId && <span className="kanban-card-account-id">{card.accountId}</span>}
            </span>
            {readOnly ? (
              <span className={`status-select status-select-${columnMeta.tone}`}>
                <columnMeta.Icon size={11} weight="bold" aria-hidden="true" /> {columnMeta.shortLabel}
              </span>
            ) : (
              <select
                className={`status-select status-select-${columnMeta.tone}`}
                aria-label={`${card.courierName} — ${card.platform} status`}
                value={card.status}
                onClick={(event) => event.stopPropagation()}
                onChange={(event) => onStatusChange(card.courierId, card.platform, event.target.value as PlatformStatus)}
              >
                {PLATFORM_STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {getPlatformStatusMeta(option).shortLabel}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>
    )
  }

  const renderCompactCard = (card: BoardCard, columnMeta: ReturnType<typeof getPlatformStatusMeta>) => {
    const cardKey = `${card.courierId}-${card.platform}`
    const confirming = confirmingRemove === cardKey

    return (
      <div
        key={cardKey}
        className="kanban-card courier-status-entry"
        role="button"
        tabIndex={0}
        draggable={!readOnly}
        onClick={() => onOpenCourier(card.courierId)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') onOpenCourier(card.courierId)
        }}
        onDragStart={(event) => {
          if (readOnly) return
          event.dataTransfer.setData(
            'text/plain',
            JSON.stringify({ courierId: card.courierId, platform: card.platform }),
          )
          event.dataTransfer.effectAllowed = 'move'
        }}
      >
        <div className="kanban-card-top">
          <div className="kanban-card-info">
            <p className="muted">{card.accountId ?? 'No account ID'}</p>
          </div>
          {!readOnly && !confirming && (
            <button
              type="button"
              className="icon-button kanban-card-remove"
              aria-label={`Remove ${card.platform} from ${card.courierName}`}
              onClick={(event) => {
                event.stopPropagation()
                setConfirmingRemove(cardKey)
              }}
            >
              <Trash size={13} />
            </button>
          )}
        </div>

        {(card.city ||
          card.notesCount ||
          card.referrerName ||
          (card.status === 'Not Applied' && (card.transferRequired || !readOnly))) && (
            <div className="kanban-card-meta">
              {card.city && (
                <span className="kanban-card-chip">
                  <MapPin size={10} weight="bold" aria-hidden="true" /> {card.city}
                </span>
              )}
              {Boolean(card.notesCount) && (
                <span className="kanban-card-chip" title={`${card.notesCount} note${card.notesCount === 1 ? '' : 's'}`}>
                  <ChatCircleText size={10} weight="bold" aria-hidden="true" /> {card.notesCount}
                </span>
              )}
              {card.referrerName && (
                <span className="kanban-card-chip" title={`Referred by ${card.referrerName}`}>
                  <UserCirclePlus size={10} weight="bold" aria-hidden="true" /> {card.referrerName}
                </span>
              )}
              {card.status === 'Not Applied' &&
                (readOnly ? (
                  card.transferRequired && (
                    <span className="kanban-card-chip kanban-card-chip-info">
                      <ArrowsLeftRight size={10} weight="bold" aria-hidden="true" /> Transfer required
                    </span>
                  )
                ) : (
                  <button
                    type="button"
                    className={`kanban-card-chip kanban-card-chip-toggle ${card.transferRequired ? 'kanban-card-chip-info' : ''}`}
                    aria-pressed={Boolean(card.transferRequired)}
                    onClick={(event) => {
                      event.stopPropagation()
                      onTransferRequiredChange(card.courierId, card.platform, !card.transferRequired)
                    }}
                  >
                    <ArrowsLeftRight size={10} weight="bold" aria-hidden="true" /> Transfer required
                  </button>
                ))}
            </div>
          )}

        {confirming ? (
          <div className="kanban-card-confirm">
            <span className="field-error">Remove {card.platform}?</span>
            <div className="kanban-card-confirm-actions">
              <button
                type="button"
                className="icon-button"
                aria-label="Cancel"
                onClick={(event) => {
                  event.stopPropagation()
                  setConfirmingRemove(null)
                }}
              >
                <X size={13} />
              </button>
              <button
                type="button"
                className="icon-button kanban-card-remove-confirm"
                aria-label={`Confirm remove ${card.platform}`}
                onClick={(event) => {
                  event.stopPropagation()
                  onRemovePlatform(card.courierId, card.platform)
                  setConfirmingRemove(null)
                }}
              >
                <Check size={13} />
              </button>
            </div>
          </div>
        ) : (
          <div className="kanban-card-footer">
            <span className="kanban-card-platform">
              <PlatformIcon platform={card.platform} size={18} />
              {card.accountId && <span className="kanban-card-account-id">{card.accountId}</span>}
            </span>
            {readOnly ? (
              <span className={`status-select status-select-${columnMeta.tone}`}>
                <columnMeta.Icon size={11} weight="bold" aria-hidden="true" /> {columnMeta.shortLabel}
              </span>
            ) : (
              <select
                className={`status-select status-select-${columnMeta.tone}`}
                aria-label={`${card.courierName} — ${card.platform} status`}
                value={card.status}
                onClick={(event) => event.stopPropagation()}
                onChange={(event) => onStatusChange(card.courierId, card.platform, event.target.value as PlatformStatus)}
              >
                {PLATFORM_STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {getPlatformStatusMeta(option).shortLabel}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="kanban-board-shell">
        <div className="kanban-view-switch" role="tablist" aria-label="Board view">
          <button type="button" className="kanban-view-toggle kanban-view-toggle-active" aria-pressed={viewMode === 'accounts'}>
            Accounts Only
          </button>
          <button type="button" className="kanban-view-toggle" aria-pressed={viewMode === 'couriers'}>
            Couriers and their accounts
          </button>
        </div>
        <div className="kanban-board">
          {PLATFORM_STATUSES.map((status) => {
            const meta = getPlatformStatusMeta(status)
            return (
              <div key={status} className="kanban-column">
                <div className={`kanban-column-head status-select-${meta.tone}`}>
                  <span className="kanban-column-title">{meta.shortLabel}</span>
                </div>
                <div className="kanban-column-list">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="kanban-card-skeleton" style={{ animationDelay: `${i * 90}ms` }} />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="kanban-board-shell">
      <div className="kanban-view-switch" role="tablist" aria-label="Board view">
        <button
          type="button"
          className={`kanban-view-toggle ${viewMode === 'accounts' ? 'kanban-view-toggle-active' : ''}`}
          aria-pressed={viewMode === 'accounts'}
          onClick={() => setViewMode('accounts')}
        >
          Accounts Only
        </button>
        <button
          type="button"
          className={`kanban-view-toggle ${viewMode === 'couriers' ? 'kanban-view-toggle-active' : ''}`}
          aria-pressed={viewMode === 'couriers'}
          onClick={() => setViewMode('couriers')}
        >
          Couriers and their accounts
        </button>
      </div>

      <div className="kanban-board">
        {viewMode === 'accounts'
          ? columns.map((column) => {
            const meta = getPlatformStatusMeta(column.status)
            return (
              <div
                key={column.status}
                className={`kanban-column ${dragOverColumn === column.status ? 'kanban-column-dragover' : ''}`}
                onDragOver={(event) => {
                  if (readOnly) return
                  event.preventDefault()
                  setDragOverColumn(column.status)
                }}
                onDragLeave={() => setDragOverColumn((current) => (current === column.status ? null : current))}
                onDrop={(event) => handleDrop(event, column.status)}
              >
                <div className={`kanban-column-head status-select-${meta.tone}`}>
                  <span className="kanban-column-title">{meta.shortLabel}</span>
                  <span className="kanban-count">{column.cards.length}</span>
                </div>

                <div className="kanban-column-list">
                  {column.cards.length === 0 ? (
                    <p className="kanban-column-empty">No accounts</p>
                  ) : (
                    column.cards.map((card) => renderCard(card, meta))
                  )}
                </div>
              </div>
            )
          })
          : (
            <div className="kanban-courier-list">
              {courierRows.length === 0 ? (
                <p className="kanban-column-empty">No accounts</p>
              ) : (
                courierRows.map((row) => {
                  const entries = Object.values(row.platforms).filter((entry): entry is BoardCard => Boolean(entry))
                  const activeCount = entries.filter((entry) => entry.status === 'Active').length
                  const hasAny = entries.length > 0
                  const summaryClass =
                    activeCount === entries.length && entries.length > 0
                      ? 'courier-row-summary courier-row-summary-success'
                      : hasAny && activeCount > 0
                        ? 'courier-row-summary courier-row-summary-warning'
                        : hasAny
                          ? 'courier-row-summary courier-row-summary-danger'
                          : 'courier-row-summary courier-row-summary-neutral'
                  const summaryLabel =
                    activeCount === entries.length && entries.length > 0
                      ? 'All active'
                      : hasAny && activeCount > 0
                        ? 'Partial'
                        : hasAny
                          ? 'Needs attention'
                          : 'No accounts'
                  const isExpanded = expandedCourierId === row.courierId
                  const statusGroups = PLATFORM_STATUSES.map((status) => ({
                    status,
                    entries: entries.filter((entry) => entry.status === status),
                  }))

                  const toggleExpanded = () =>
                    setExpandedCourierId((current) => (current === row.courierId ? null : row.courierId))

                  return (
                    <div key={row.courierId} className={`courier-row ${isExpanded ? 'courier-row-expanded' : ''}`}>
                      <div
                        className="courier-row-main"
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={toggleExpanded}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            toggleExpanded()
                          }
                        }}
                      >
                        <div className="courier-row-profile">
                          {row.documentPreview ? (
                            <img className="avatar avatar-sm avatar-image" src={row.documentPreview} alt="" />
                          ) : (
                            <div className="avatar avatar-sm">{row.courierName.charAt(0)}</div>
                          )}
                          <div className="courier-row-info">
                            <strong>{row.courierName}</strong>
                            <p className="muted">{row.email}</p>
                          </div>
                        </div>

                        <div className="courier-row-platform-preview">
                          {entries.map((entry) => {
                            const meta = getPlatformStatusMeta(entry.status)
                            return (
                              <span
                                key={entry.platform}
                                className={`courier-row-platform-dot status-select-${meta.tone}`}
                                title={`${entry.platform}: ${meta.shortLabel}`}
                              >
                                <PlatformIcon platform={entry.platform} size={13} />
                              </span>
                            )
                          })}
                        </div>

                        <span className={summaryClass}>{summaryLabel}</span>

                        <span className="courier-row-caret" aria-hidden="true">
                          {isExpanded ? <CaretDown size={14} weight="bold" /> : <CaretRight size={14} weight="bold" />}
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="courier-status-grid">
                          {statusGroups.map(({ status, entries: groupEntries }) => {
                            const meta = getPlatformStatusMeta(status)
                            return (
                              <div key={status} className={`courier-status-column courier-status-column-${meta.tone}`}>
                                <div className={`courier-status-column-head status-select-${meta.tone}`}>
                                  <span>{meta.shortLabel}</span>
                                  <span>{groupEntries.length}</span>
                                </div>
                                <div className="courier-status-column-list">
                                  {groupEntries.length === 0 ? (
                                    <span className="courier-status-empty">—</span>
                                  ) : (
                                    groupEntries.map((entry) => renderCompactCard(entry, meta))
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          )}
      </div>
    </div>
  )
}

export default ManagerBoard