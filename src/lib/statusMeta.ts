import type { Icon } from '@phosphor-icons/react'
import {
  ArrowsClockwise,
  CheckCircle,
  Circle,
  CircleDashed,
  Clock,
  CurrencyCircleDollar,
  XCircle,
} from '@phosphor-icons/react'
import type { BonusStatus, PlatformStatus, RequestStatus } from '../types'

export type Tone = 'neutral' | 'warning' | 'success' | 'danger' | 'info' | 'progress'

export type StatusMeta = {
  label: string
  /** Shorter variant for tight spaces (kanban column headers, card status controls). */
  shortLabel: string
  tone: Tone
  Icon: Icon
}

const platformStatusMeta: Record<PlatformStatus, StatusMeta> = {
  'Not Applied': { label: 'Not Applied', shortLabel: 'Not Applied', tone: 'neutral', Icon: Circle },
  'Waiting for Activation': { label: 'Waiting for Activation', shortLabel: 'Waiting', tone: 'warning', Icon: Clock },
  Active: { label: 'Active', shortLabel: 'Active', tone: 'success', Icon: CheckCircle },
  Rejected: { label: 'Rejected', shortLabel: 'Rejected', tone: 'danger', Icon: XCircle },
}

const requestStatusMeta: Record<RequestStatus, StatusMeta> = {
  Open: { label: 'Open', shortLabel: 'Open', tone: 'info', Icon: CircleDashed },
  'In Progress': { label: 'In Progress', shortLabel: 'In Progress', tone: 'progress', Icon: ArrowsClockwise },
  Resolved: { label: 'Resolved', shortLabel: 'Resolved', tone: 'success', Icon: CheckCircle },
}

const bonusStatusMeta: Record<BonusStatus, StatusMeta> = {
  'Not Due': { label: 'Not Due', shortLabel: 'Not Due', tone: 'neutral', Icon: Circle },
  Pending: { label: 'Pending', shortLabel: 'Pending', tone: 'warning', Icon: Clock },
  Paid: { label: 'Paid', shortLabel: 'Paid', tone: 'success', Icon: CurrencyCircleDollar },
}

export function getPlatformStatusMeta(status: PlatformStatus): StatusMeta {
  return platformStatusMeta[status]
}

export function getRequestStatusMeta(status: RequestStatus): StatusMeta {
  return requestStatusMeta[status]
}

export function getBonusStatusMeta(status: BonusStatus): StatusMeta {
  return bonusStatusMeta[status]
}
