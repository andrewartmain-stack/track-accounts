export type Role = 'admin' | 'manager'

export type Profile = {
  id: string
  role: Role
  managerId: string | null
  displayName: string | null
}

export type ManagerRow = {
  id: string
  name: string
}

export type Platform = 'Bolt' | 'Wolt' | 'Glovo'

export const PLATFORMS: Platform[] = ['Bolt', 'Wolt', 'Glovo']

export type PlatformStatus = 'Not Applied' | 'Waiting for Activation' | 'Active' | 'Rejected'

export const PLATFORM_STATUSES: PlatformStatus[] = ['Not Applied', 'Waiting for Activation', 'Active', 'Rejected']

export type PlatformEntry = {
  platform: Platform
  status: PlatformStatus
  accountId?: string
  /** Only meaningful while status is "Not Applied" — flags that a transfer (not a fresh application) is what's needed. */
  transferRequired?: boolean
}

export type ContractStatus = 'Not Sent' | 'Sent' | 'Signed'

export const CONTRACT_STATUSES: ContractStatus[] = ['Not Sent', 'Sent', 'Signed']

export type Courier = {
  id: string
  managerId: string
  name: string
  email: string
  phone: string
  city?: string
  iban?: string
  commissionRate?: number
  contractStatus: ContractStatus
  platforms: PlatformEntry[]
  documentPreview?: string
  selfiePreview?: string
  notesCount?: number
  createdAt: string
}

export type CourierNote = {
  id: string
  courierId: string
  managerId: string
  body: string
  createdBy?: string
  createdAt: string
}

export type RequestType =
  | 'Change phone number'
  | 'Change email'
  | 'Change city'
  | 'Offboarding'
  | 'Transfer'
  | 'Block account'
  | 'Unblock account'
  | 'Other'

export const REQUEST_TYPES: RequestType[] = [
  'Change phone number',
  'Change email',
  'Change city',
  'Offboarding',
  'Transfer',
  'Block account',
  'Unblock account',
  'Other',
]

export type RequestStatus = 'Open' | 'In Progress' | 'Resolved'

export const REQUEST_STATUSES: RequestStatus[] = ['Open', 'In Progress', 'Resolved']

export type RequestItem = {
  id: string
  managerId: string
  type: RequestType
  courierId: string
  courierName: string
  platform?: Platform
  notes?: string
  attachmentPreview?: string
  status: RequestStatus
  createdAt: string
}

export type BonusStatus = 'Not Due' | 'Pending' | 'Paid'

export const BONUS_STATUSES: BonusStatus[] = ['Not Due', 'Pending', 'Paid']

export type Referral = {
  id: string
  managerId: string
  referrerCourierId: string | null
  referrerName: string
  referrerPhone?: string
  referredCourierId: string
  referredName: string
  bonusAmount: number | null
  bonusStatus: BonusStatus
  createdAt: string
}
