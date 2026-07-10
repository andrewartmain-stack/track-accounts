import { useMemo, useState } from 'react'
import { ArrowsLeftRight, Check, ChatCircleText, MapPin, Trash, UserCirclePlus, X } from '@phosphor-icons/react'
import type { Courier, Platform, PlatformStatus, Referral } from '../types'
import { PLATFORM_STATUSES } from '../types'
import { getPlatformStatusMeta } from '../lib/statusMeta'
import PlatformIcon from './ui/PlatformIcon'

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

  const columns = PLATFORM_STATUSES.map((status) => ({
    status,
    cards: cards.filter((card) => card.status === status),
  }))

  const handleDrop = (event: React.DragEvent<HTMLDivElement>, status: PlatformStatus) => {
    event.preventDefault()
    setDragOverColumn(null)
    if (readOnly) return
    const raw = event.dataTransfer.getData('text/plain')
    if (!raw) return
    const { courierId, platform } = JSON.parse(raw) as { courierId: string; platform: Platform }
    onStatusChange(courierId, platform, status)
  }

  if (loading) {
    return (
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
    )
  }

  return (
    <div className="kanban-board">
      {columns.map((column) => {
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
                column.cards.map((card) => {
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
                            <span className={`status-select status-select-${meta.tone}`}>
                              <meta.Icon size={11} weight="bold" aria-hidden="true" /> {meta.shortLabel}
                            </span>
                          ) : (
                            <select
                              className={`status-select status-select-${meta.tone}`}
                              aria-label={`${card.courierName} — ${card.platform} status`}
                              value={card.status}
                              onClick={(event) => event.stopPropagation()}
                              onChange={(event) =>
                                onStatusChange(card.courierId, card.platform, event.target.value as PlatformStatus)
                              }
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
                })
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default ManagerBoard
