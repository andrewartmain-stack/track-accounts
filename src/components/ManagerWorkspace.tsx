import { useState } from 'react'
import { ChatsCircle, IdentificationCard, Plus, UploadSimple, UsersThree } from '@phosphor-icons/react'
import Button from './ui/Button'
import Modal from './ui/Modal'
import ManagerBoard from './ManagerBoard'
import RequestList from './RequestList'
import ReferralsList from './ReferralsList'
import CourierDetailModal from './CourierDetailModal'
import ImportRosterModal from './ImportRosterModal'
import NewAccountForm, { type NewAccountInput } from './NewAccountForm'
import NewRequestForm, { type NewRequestInput } from './NewRequestForm'
import useCouriers from '../hooks/useCouriers'
import useRequests from '../hooks/useRequests'
import useReferrals from '../hooks/useReferrals'
import { useToast } from './ToastProvider'
import {
  createCourier,
  deleteCourier,
  deletePlatform,
  updateCourier,
  updatePlatformStatus,
  updatePlatformTransferRequired,
  type UpdateCourierInput,
} from '../lib/couriers'
import { createRequest, updateRequestStatus } from '../lib/requests'
import { updateReferralBonus } from '../lib/referrals'
import type { BonusStatus, Platform, PlatformStatus, RequestStatus } from '../types'

export const WORKSPACE_TABS = [
  { key: 'couriers', label: 'Couriers', Icon: IdentificationCard },
  { key: 'requests', label: 'Requests', Icon: ChatsCircle },
  { key: 'referrals', label: 'Referrals', Icon: UsersThree },
] as const

export type WorkspaceTabKey = (typeof WORKSPACE_TABS)[number]['key']

type ManagerWorkspaceProps = {
  managerId: string
  managerName: string
  activeTab: WorkspaceTabKey
  readOnly?: boolean
  searchQuery?: string
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function ManagerWorkspace({ managerId, managerName, activeTab, readOnly = false, searchQuery = '' }: ManagerWorkspaceProps) {
  const [showAccountForm, setShowAccountForm] = useState(false)
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [selectedCourierId, setSelectedCourierId] = useState<string | null>(null)
  const { showToast } = useToast()

  const { couriers, loading: couriersLoading, setCouriers, refetch: refetchCouriers } = useCouriers(managerId)
  const { requests, setRequests, refetch: refetchRequests } = useRequests(managerId)
  const { referrals, setReferrals, refetch: refetchReferrals } = useReferrals(managerId)

  const handleAddCourier = async (input: NewAccountInput) => {
    await createCourier({
      managerId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      city: input.city,
      iban: input.iban,
      commissionRate: input.commissionRate,
      contractStatus: input.contractStatus,
      platforms: input.platforms,
      documentFile: input.documentFile,
      selfieFile: input.selfieFile,
      referredByCourierId: input.referredByCourierId,
      referrerName: input.referrerName,
      referrerPhone: input.referrerPhone,
      bonusAmount: input.bonusAmount,
    })
    setShowAccountForm(false)
    showToast(`${input.name} added`)
    refetchCouriers()
  }

  const handleStatusChange = (courierId: string, platform: Platform, status: PlatformStatus) => {
    const previous = couriers
    setCouriers((current) =>
      current.map((courier) =>
        courier.id === courierId
          ? { ...courier, platforms: courier.platforms.map((entry) => (entry.platform === platform ? { ...entry, status } : entry)) }
          : courier,
      ),
    )
    updatePlatformStatus(courierId, platform, status)
      .then(() => showToast(`${platform} status updated to "${status}"`))
      .catch((error) => {
        setCouriers(previous)
        showToast(errorMessage(error, 'Failed to update status'), 'danger')
      })
  }

  const handleTransferRequiredChange = (courierId: string, platform: Platform, transferRequired: boolean) => {
    const previous = couriers
    setCouriers((current) =>
      current.map((courier) =>
        courier.id === courierId
          ? {
              ...courier,
              platforms: courier.platforms.map((entry) => (entry.platform === platform ? { ...entry, transferRequired } : entry)),
            }
          : courier,
      ),
    )
    updatePlatformTransferRequired(courierId, platform, transferRequired).catch((error) => {
      setCouriers(previous)
      showToast(errorMessage(error, 'Failed to update transfer flag'), 'danger')
    })
  }

  const handleRemovePlatform = (courierId: string, platform: Platform) => {
    const previous = couriers
    setCouriers((current) =>
      current.map((courier) =>
        courier.id === courierId
          ? { ...courier, platforms: courier.platforms.filter((entry) => entry.platform !== platform) }
          : courier,
      ),
    )
    deletePlatform(courierId, platform)
      .then(() => showToast(`${platform} removed`))
      .catch((error) => {
        setCouriers(previous)
        showToast(errorMessage(error, `Failed to remove ${platform}`), 'danger')
      })
  }

  const handleAddRequest = async (input: NewRequestInput) => {
    await createRequest({
      managerId,
      type: input.type,
      courierId: input.courierId,
      platform: input.platform,
      notes: input.notes,
      attachmentFile: input.attachmentFile,
    })
    setShowRequestForm(false)
    showToast('Support request added')
    refetchRequests()
  }

  const handleRequestStatusChange = (requestId: string, status: RequestStatus) => {
    const previous = requests
    setRequests((current) => current.map((request) => (request.id === requestId ? { ...request, status } : request)))
    updateRequestStatus(requestId, status)
      .then(() => showToast(`Request status updated to "${status}"`))
      .catch((error) => {
        setRequests(previous)
        showToast(errorMessage(error, 'Failed to update request status'), 'danger')
      })
  }

  const handleUpdateBonus = (referralId: string, amount: number | null, status: BonusStatus) => {
    const previous = referrals
    setReferrals((current) =>
      current.map((referral) => (referral.id === referralId ? { ...referral, bonusAmount: amount, bonusStatus: status } : referral)),
    )
    updateReferralBonus(referralId, amount, status)
      .then(() => showToast('Referral bonus updated'))
      .catch((error) => {
        setReferrals(previous)
        showToast(errorMessage(error, 'Failed to update referral bonus'), 'danger')
      })
  }

  const handleSaveCourier = async (courierId: string, input: UpdateCourierInput) => {
    const previous = couriers
    setCouriers((current) => current.map((courier) => (courier.id === courierId ? { ...courier, ...input } : courier)))
    try {
      await updateCourier(courierId, input)
      showToast('Courier updated')
    } catch (error) {
      setCouriers(previous)
      showToast(errorMessage(error, 'Failed to update courier'), 'danger')
      throw error
    }
  }

  const handleDeleteCourier = async (courierId: string) => {
    const previous = couriers
    setCouriers((current) => current.filter((courier) => courier.id !== courierId))
    try {
      await deleteCourier(courierId)
      showToast('Courier deleted')
    } catch (error) {
      setCouriers(previous)
      showToast(errorMessage(error, 'Failed to delete courier'), 'danger')
      throw error
    }
  }

  const selectedCourier = couriers.find((courier) => courier.id === selectedCourierId)

  return (
    <>
      <header className="topbar">
        <div>
          <p className="eyebrow">Manager board</p>
          <h2>{managerName}</h2>
        </div>
        <div className="topbar-actions">
          {!readOnly && (
            <Button variant="soft" onClick={() => setShowImportModal(true)}>
              <UploadSimple size={16} weight="bold" /> Import roster
            </Button>
          )}
          <Button variant="primary" onClick={() => setShowAccountForm(true)}>
            <Plus size={16} weight="bold" /> Add courier
          </Button>
        </div>
      </header>

      <div className="workspace-panel">
        {activeTab === 'couriers' && (
          <ManagerBoard
            couriers={couriers}
            referrals={referrals}
            loading={couriersLoading && couriers.length === 0}
            searchQuery={searchQuery}
            readOnly={readOnly}
            onStatusChange={handleStatusChange}
            onOpenCourier={setSelectedCourierId}
            onRemovePlatform={handleRemovePlatform}
            onTransferRequiredChange={handleTransferRequiredChange}
          />
        )}

        {activeTab === 'requests' && (
          <>
            <div className="inline-actions">
              <Button variant="soft" onClick={() => setShowRequestForm(true)}>
                <Plus size={16} weight="bold" /> New support request
              </Button>
            </div>
            <RequestList requests={requests} searchQuery={searchQuery} readOnly={readOnly} onStatusChange={handleRequestStatusChange} />
          </>
        )}

        {activeTab === 'referrals' && (
          <ReferralsList referrals={referrals} readOnly={readOnly} onUpdateBonus={handleUpdateBonus} />
        )}
      </div>

      {showAccountForm && (
        <Modal
          title="New account request"
          description="Collect courier details, platform selection, and verification photos."
          onClose={() => setShowAccountForm(false)}
        >
          <NewAccountForm
            existingCouriers={couriers.map((courier) => ({ id: courier.id, name: courier.name }))}
            onSubmit={handleAddCourier}
            onCancel={() => setShowAccountForm(false)}
          />
        </Modal>
      )}

      {showImportModal && (
        <ImportRosterModal
          managerId={managerId}
          managerName={managerName}
          onClose={() => setShowImportModal(false)}
          onImported={() => {
            refetchCouriers()
            refetchReferrals()
            showToast('Roster imported')
          }}
        />
      )}

      {showRequestForm && (
        <Modal title="New support request" onClose={() => setShowRequestForm(false)}>
          <NewRequestForm
            couriers={couriers.map((courier) => ({ id: courier.id, name: courier.name }))}
            onSubmit={handleAddRequest}
            onCancel={() => setShowRequestForm(false)}
          />
        </Modal>
      )}

      {selectedCourier && (
        <CourierDetailModal
          courier={selectedCourier}
          readOnly={readOnly}
          onClose={() => setSelectedCourierId(null)}
          onSave={(input) => handleSaveCourier(selectedCourier.id, input)}
          onDelete={() => handleDeleteCourier(selectedCourier.id)}
        />
      )}
    </>
  )
}

export default ManagerWorkspace
