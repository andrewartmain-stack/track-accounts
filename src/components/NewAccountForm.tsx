import { useState } from 'react'
import Button from './ui/Button'
import TextField from './ui/TextField'
import SelectField from './ui/SelectField'
import CitySelect from './ui/CitySelect'
import FileField from './ui/FileField'
import PlatformPicker from './ui/PlatformPicker'
import useFilePreview from '../hooks/useFilePreview'
import { CONTRACT_STATUSES, type ContractStatus, type Platform } from '../types'

export type NewAccountInput = {
  name: string
  email: string
  phone: string
  city: string
  iban?: string
  commissionRate?: number
  contractStatus?: ContractStatus
  platforms: Platform[]
  documentFile: File
  selfieFile: File
  referredByCourierId?: string
  referrerName?: string
  referrerPhone?: string
  bonusAmount?: number
}

type NewAccountFormProps = {
  existingCouriers: { id: string; name: string }[]
  onSubmit: (input: NewAccountInput) => Promise<void>
  onCancel: () => void
}

function NewAccountForm({ existingCouriers, onSubmit, onCancel }: NewAccountFormProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [iban, setIban] = useState('')
  const [commissionPercent, setCommissionPercent] = useState('')
  const [contractStatus, setContractStatus] = useState<ContractStatus>('Not Sent')
  const [platforms, setPlatforms] = useState<Platform[]>([])
  const [referrerName, setReferrerName] = useState('')
  const [referrerPhone, setReferrerPhone] = useState('')
  const [bonusAmount, setBonusAmount] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | undefined>(undefined)
  const document = useFilePreview()
  const selfie = useFilePreview()

  const togglePlatform = (platform: Platform) => {
    setPlatforms((current) =>
      current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform],
    )
  }

  const errors = {
    name: submitted && !name.trim() ? 'Enter the courier’s full name.' : undefined,
    email: submitted && !email.trim() ? 'Enter an email address.' : undefined,
    phone: submitted && !phone.trim() ? 'Enter a phone number.' : undefined,
    platforms: submitted && platforms.length === 0 ? 'Select at least one platform.' : undefined,
    document: submitted && !document.file ? 'Upload the identity document.' : undefined,
    selfie: submitted && !selfie.file ? 'Upload the selfie with document.' : undefined,
  }

  const hasErrors = Object.values(errors).some(Boolean)

  const handleSubmit = async () => {
    setSubmitted(true)
    setSubmitError(undefined)
    const firstInvalidId = !name.trim()
      ? 'courier-name'
      : !email.trim()
        ? 'email'
        : !phone.trim()
          ? 'phone'
          : platforms.length === 0
            ? undefined
            : !document.file
              ? 'document'
              : !selfie.file
                ? 'selfie'
                : undefined

    if (firstInvalidId) {
      window.document.getElementById(firstInvalidId)?.focus()
      return
    }
    if (!name.trim() || !email.trim() || !phone.trim() || platforms.length === 0) return
    if (!document.file || !selfie.file) return

    const referrer = existingCouriers.find((courier) => courier.name === referrerName.trim())

    setSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        iban: iban.trim() || undefined,
        commissionRate: commissionPercent.trim() === '' ? undefined : Number(commissionPercent) / 100,
        contractStatus,
        platforms,
        documentFile: document.file,
        selfieFile: selfie.file,
        referredByCourierId: referrer?.id,
        referrerName: referrerName.trim() || undefined,
        referrerPhone: referrerPhone.trim() || undefined,
        bonusAmount: bonusAmount.trim() === '' ? undefined : Number(bonusAmount),
      })
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Something went wrong — please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      className="form-grid"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        handleSubmit()
      }}
    >
      <TextField id="courier-name" label="Courier full name" value={name} onChange={setName} required error={errors.name} />
      <div className="form-row">
        <TextField id="email" label="Email" type="email" value={email} onChange={setEmail} required autoComplete="email" error={errors.email} />
        <TextField id="phone" label="Phone number" type="tel" value={phone} onChange={setPhone} required autoComplete="tel" error={errors.phone} />
      </div>
      <CitySelect id="city" label="City" value={city} onChange={setCity} helperText="Optional — helps route support requests later." />

      <div className="form-row">
        <TextField id="iban" label="IBAN" value={iban} onChange={setIban} placeholder="RO.." />
        <TextField
          id="commission"
          label="Sub fleet Abu ElKawamel & Abu Rayen (2)"
          value={commissionPercent}
          onChange={setCommissionPercent}
          placeholder="e.g. 8"
        />
      </div>
      <SelectField
        id="contract-status"
        label="Contract status"
        value={contractStatus}
        onChange={(value) => setContractStatus(value as ContractStatus)}
        options={CONTRACT_STATUSES}
      />

      <div className="form-row">
        <TextField
          id="referred-by"
          label="Recommender name"
          value={referrerName}
          onChange={setReferrerName}
          helperText="Optional — credit whoever brought this courier in, even if they're not tracked here."
          list={existingCouriers.length > 0 ? 'existing-courier-names' : undefined}
        />
        <TextField id="referred-by-phone" label="Recommender phone" value={referrerPhone} onChange={setReferrerPhone} />
      </div>
      {existingCouriers.length > 0 && (
        <datalist id="existing-courier-names">
          {existingCouriers.map((courier) => (
            <option key={courier.id} value={courier.name} />
          ))}
        </datalist>
      )}
      <TextField
        id="referral-bonus"
        label="Referral bonus amount"
        value={bonusAmount}
        onChange={setBonusAmount}
        placeholder="e.g. 90"
      />

      <PlatformPicker selected={platforms} onToggle={togglePlatform} required />
      {errors.platforms && <p className="field-error" role="alert">{errors.platforms}</p>}

      <div className="form-row">
        <FileField
          id="document"
          label="Identity document"
          previewUrl={document.previewUrl}
          fileName={document.file?.name}
          required
          helperText="ID card, residence permit, or passport photo."
          onSelect={document.setFile}
          onClear={document.clear}
        />
        <FileField
          id="selfie"
          label="Selfie with document"
          previewUrl={selfie.previewUrl}
          fileName={selfie.file?.name}
          required
          helperText="Courier holding the same document, face visible."
          onSelect={selfie.setFile}
          onClear={selfie.clear}
        />
      </div>
      {(errors.document || errors.selfie) && (
        <p className="field-error" role="alert">
          {errors.document ?? errors.selfie}
        </p>
      )}

      {submitError && (
        <p className="field-error" role="alert">
          {submitError}
        </p>
      )}

      <div className="modal-actions">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={submitting || (submitted && hasErrors)}>
          {submitting ? 'Submitting…' : 'Submit request'}
        </Button>
      </div>
    </form>
  )
}

export default NewAccountForm
