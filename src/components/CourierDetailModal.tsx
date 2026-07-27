import { useEffect, useState } from 'react'
import { ArrowsLeftRight, Certificate, Trash } from '@phosphor-icons/react'
import Modal from './ui/Modal'
import Button from './ui/Button'
import TextField from './ui/TextField'
import SelectField from './ui/SelectField'
import CitySelect from './ui/CitySelect'
import PlatformIcon from './ui/PlatformIcon'
import CourierCertificateModal from './CourierCertificateModal'
import useCourierNotes from '../hooks/useCourierNotes'
import { getPlatformStatusMeta } from '../lib/statusMeta'
import { addCourierNote } from '../lib/notes'
import { getCourierReferral, upsertCourierReferral } from '../lib/referrals'
import { updatePlatformAccountId, updatePlatformTransferRequired } from '../lib/couriers'
import { CONTRACT_STATUSES, type Courier } from '../types'
import type { UpdateCourierInput } from '../lib/couriers'

type CourierDetailModalProps = {
  courier: Courier
  readOnly?: boolean
  onClose: () => void
  onSave: (input: UpdateCourierInput) => Promise<void>
  onDelete: () => Promise<void>
}

function formatCommission(rate?: number): string {
  return rate === undefined ? '' : String(Math.round(rate * 10000) / 100)
}

function NotesSection({ courierId, managerId, readOnly }: { courierId: string; managerId: string; readOnly: boolean }) {
  const { notes, loading, setNotes } = useCourierNotes(courierId)
  const [draft, setDraft] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)

  const handleAdd = async () => {
    if (!draft.trim()) return
    setSubmitting(true)
    setError(undefined)
    try {
      const note = await addCourierNote(courierId, managerId, draft)
      setNotes((current) => [note, ...current])
      setDraft('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add note')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="courier-notes">
      <h4 className="courier-notes-title">Notes</h4>

      {!readOnly && (
        <div className="courier-notes-add">
          <textarea
            className="textarea-input"
            rows={2}
            placeholder="Add a note…"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button type="button" variant="soft" disabled={submitting || !draft.trim()} onClick={handleAdd}>
            {submitting ? 'Adding…' : 'Add note'}
          </Button>
        </div>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="muted">Loading notes…</p>
      ) : notes.length === 0 ? (
        <p className="muted">No notes yet.</p>
      ) : (
        <ul className="courier-notes-list">
          {notes.map((note) => (
            <li key={note.id} className="courier-note-item">
              <p>{note.body}</p>
              <span className="courier-note-meta">{new Date(note.createdAt).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function CourierDetailModal({ courier, readOnly = false, onClose, onSave, onDelete }: CourierDetailModalProps) {
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [saveError, setSaveError] = useState<string | undefined>(undefined)
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined)
  const [name, setName] = useState(courier.name)
  const [email, setEmail] = useState(courier.email)
  const [phone, setPhone] = useState(courier.phone)
  const [city, setCity] = useState(courier.city ?? '')
  const [iban, setIban] = useState(courier.iban ?? '')
  const [commissionPercent, setCommissionPercent] = useState(formatCommission(courier.commissionRate))
  const [contractStatus, setContractStatus] = useState(courier.contractStatus)
  const [accountIds, setAccountIds] = useState<Record<string, string>>(
    Object.fromEntries(courier.platforms.map((entry) => [entry.platform, entry.accountId ?? ''])),
  )
  const [transferRequired, setTransferRequired] = useState<Record<string, boolean>>(
    Object.fromEntries(courier.platforms.map((entry) => [entry.platform, entry.transferRequired ?? false])),
  )
  const [showCertificate, setShowCertificate] = useState(false)

  const [referrerName, setReferrerName] = useState('')
  const [referrerPhone, setReferrerPhone] = useState('')
  const [bonusAmount, setBonusAmount] = useState('')
  const [referralLoading, setReferralLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setReferralLoading(true)
    getCourierReferral(courier.id)
      .then((referral) => {
        if (cancelled) return
        setReferrerName(referral?.referrerName ?? '')
        setReferrerPhone(referral?.referrerPhone ?? '')
        setBonusAmount(referral?.bonusAmount != null ? String(referral.bonusAmount) : '')
      })
      .finally(() => {
        if (!cancelled) setReferralLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [courier.id])

  const allPlatformsActive = courier.platforms.length > 0 && courier.platforms.every((entry) => entry.status === 'Active')

  const handleSave = async () => {
    if (!name.trim() || !email.trim() || !phone.trim()) return
    setSaveError(undefined)
    setSaving(true)
    try {
      const commissionRate = commissionPercent.trim() === '' ? undefined : Number(commissionPercent) / 100
      await onSave({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        iban: iban.trim() || undefined,
        commissionRate,
        contractStatus,
      })

      await Promise.all(
        courier.platforms.flatMap((entry) => {
          const calls: Promise<void>[] = []
          const value = (accountIds[entry.platform] ?? '').trim()
          if (value !== (entry.accountId ?? '')) {
            calls.push(updatePlatformAccountId(courier.id, entry.platform, value || null))
          }
          const wantsTransfer = transferRequired[entry.platform] ?? false
          if (entry.status === 'Not Applied' && wantsTransfer !== (entry.transferRequired ?? false)) {
            calls.push(updatePlatformTransferRequired(courier.id, entry.platform, wantsTransfer))
          }
          return calls
        }),
      )

      await upsertCourierReferral(
        courier.id,
        courier.managerId,
        referrerName.trim()
          ? {
            referrerName,
            referrerPhone,
            bonusAmount: bonusAmount.trim() === '' ? null : Number(bonusAmount),
          }
          : null,
      )

      setMode('view')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Something went wrong — please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleteError(undefined)
    setDeleting(true)
    try {
      await onDelete()
      onClose()
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Something went wrong — please try again.')
      setDeleting(false)
    }
  }

  return (
    <Modal title={mode === 'edit' ? `Edit ${courier.name}` : courier.name} onClose={onClose}>
      {mode === 'edit' ? (
        <div className="form-grid">
          <TextField id="edit-name" label="Courier full name" value={name} onChange={setName} required />
          <div className="form-row">
            <TextField id="edit-email" label="Email" type="email" value={email} onChange={setEmail} required />
            <TextField id="edit-phone" label="Phone number" type="tel" value={phone} onChange={setPhone} required />
          </div>
          <CitySelect id="edit-city" label="City" value={city} onChange={setCity} />

          <div className="form-row">
            <TextField id="edit-iban" label="IBAN" value={iban} onChange={setIban} placeholder="RO.." />
            <TextField
              id="edit-commission"
              label="Sub fleet Abu ElKawamel & Abu Rayen (2)"
              type="text"
              value={commissionPercent}
              onChange={setCommissionPercent}
              placeholder="e.g. 8"
            />
          </div>
          <SelectField
            id="edit-contract"
            label="Contract status"
            value={contractStatus}
            onChange={(value) => setContractStatus(value as typeof contractStatus)}
            options={CONTRACT_STATUSES}
          />

          {courier.platforms.length > 0 && (
            <div className="field">
              <label>Platform account IDs</label>
              {courier.platforms.map((entry) => (
                <div className="platform-account-id-row" key={entry.platform}>
                  <PlatformIcon platform={entry.platform} size={18} />
                  <input
                    type="text"
                    className="text-input"
                    aria-label={`${entry.platform} account ID`}
                    placeholder={`${entry.platform} account ID`}
                    value={accountIds[entry.platform] ?? ''}
                    onChange={(event) => setAccountIds((current) => ({ ...current, [entry.platform]: event.target.value }))}
                  />
                  {entry.status === 'Not Applied' && (
                    <label className="platform-transfer-required">
                      <input
                        type="checkbox"
                        checked={transferRequired[entry.platform] ?? false}
                        onChange={(event) =>
                          setTransferRequired((current) => ({ ...current, [entry.platform]: event.target.checked }))
                        }
                      />
                      Transfer required
                    </label>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="form-row">
            <TextField id="edit-referrer-name" label="Recommender name" value={referrerName} onChange={setReferrerName} />
            <TextField id="edit-referrer-phone" label="Recommender phone" value={referrerPhone} onChange={setReferrerPhone} />
          </div>
          <TextField
            id="edit-bonus-amount"
            label="Referral bonus amount"
            type="text"
            value={bonusAmount}
            onChange={setBonusAmount}
            placeholder="e.g. 90"
            helperText="Paid/pending status is managed from the Referrals tab."
          />

          {saveError && (
            <p className="field-error" role="alert">
              {saveError}
            </p>
          )}

          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={() => setMode('view')}>
              Cancel
            </Button>
            <Button type="button" variant="primary" disabled={saving} onClick={handleSave}>
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="courier-detail">
          <div className="courier-detail-images">
            {courier.documentPreview && (
              <a href={courier.documentPreview} target="_blank" rel="noreferrer" className="courier-detail-image">
                <img src={courier.documentPreview} alt={`${courier.name} identity document`} />
                <span className="field-helper">Identity document</span>
              </a>
            )}
            {courier.selfiePreview && (
              <a href={courier.selfiePreview} target="_blank" rel="noreferrer" className="courier-detail-image">
                <img src={courier.selfiePreview} alt={`${courier.name} selfie with document`} />
                <span className="field-helper">Selfie with document</span>
              </a>
            )}
          </div>

          <dl className="courier-detail-fields">
            <div>
              <dt className="field-helper">Email</dt>
              <dd>{courier.email}</dd>
            </div>
            <div>
              <dt className="field-helper">Phone</dt>
              <dd>{courier.phone}</dd>
            </div>
            <div>
              <dt className="field-helper">City</dt>
              <dd>{courier.city ?? '—'}</dd>
            </div>
            <div>
              <dt className="field-helper">IBAN</dt>
              <dd>{courier.iban ?? '—'}</dd>
            </div>
            <div>
              <dt className="field-helper">Sub fleet Abu ElKawamel & Abu Rayen (2)</dt>
              <dd>{courier.commissionRate !== undefined ? `${formatCommission(courier.commissionRate)}%` : '—'}</dd>
            </div>
            <div>
              <dt className="field-helper">Contract</dt>
              <dd>{courier.contractStatus}</dd>
            </div>
            <div>
              <dt className="field-helper">Recommender</dt>
              <dd>
                {referralLoading
                  ? 'Loading…'
                  : referrerName
                    ? [referrerName, referrerPhone, bonusAmount && `bonus ${bonusAmount}`].filter(Boolean).join(' · ')
                    : '—'}
              </dd>
            </div>
            <div>
              <dt className="field-helper">Added</dt>
              <dd>{courier.createdAt}</dd>
            </div>
          </dl>

          <div className="courier-detail-platforms">
            {courier.platforms.map((entry) => {
              const meta = getPlatformStatusMeta(entry.status)
              return (
                <span key={entry.platform} className="platform-status-pill">
                  <PlatformIcon platform={entry.platform} size={18} />
                  <span className={`status-select status-select-${meta.tone}`}>
                    <meta.Icon size={13} weight="bold" aria-hidden="true" /> {meta.label}
                  </span>
                  {entry.accountId && <span className="platform-account-id">{entry.accountId}</span>}
                  {entry.status === 'Not Applied' && entry.transferRequired && (
                    <span className="status-select status-select-info">
                      <ArrowsLeftRight size={13} weight="bold" aria-hidden="true" /> Transfer required
                    </span>
                  )}
                </span>
              )
            })}
          </div>
          {!readOnly && courier.platforms.length > 0 && (
            <p className="field-helper">
              To remove just one platform, use the trash icon on that platform's card in the Couriers board instead.
            </p>
          )}

          {allPlatformsActive && (
            <div className="certificate-banner">
              <span>🎉 All platforms are active!</span>
              <Button type="button" variant="soft" onClick={() => setShowCertificate(true)}>
                <Certificate size={16} weight="bold" /> Generate certificate
              </Button>
            </div>
          )}

          <NotesSection courierId={courier.id} managerId={courier.managerId} readOnly={readOnly} />

          {deleteError && (
            <p className="field-error" role="alert">
              {deleteError}
            </p>
          )}

          {!readOnly && (
            <div className="modal-actions">
              {confirmingDelete ? (
                <>
                  <span className="field-error">
                    Permanently delete {courier.name} — all platforms ({courier.platforms.map((entry) => entry.platform).join(', ') || 'none'}), requests, and referrals? This cannot be undone.
                  </span>
                  <Button type="button" variant="ghost" onClick={() => setConfirmingDelete(false)}>
                    Cancel
                  </Button>
                  <Button type="button" variant="danger" disabled={deleting} onClick={handleDelete}>
                    <Trash size={16} weight="bold" /> {deleting ? 'Deleting…' : 'Confirm delete'}
                  </Button>
                </>
              ) : (
                <>
                  <Button type="button" variant="danger" onClick={() => setConfirmingDelete(true)}>
                    <Trash size={16} weight="bold" /> Delete entire courier
                  </Button>
                  <Button type="button" variant="primary" onClick={() => setMode('edit')}>
                    Edit
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {showCertificate && <CourierCertificateModal courier={courier} onClose={() => setShowCertificate(false)} />}
    </Modal>
  )
}

export default CourierDetailModal
