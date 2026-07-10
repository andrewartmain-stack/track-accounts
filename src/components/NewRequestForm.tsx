import { useState } from 'react'
import Button from './ui/Button'
import SelectField from './ui/SelectField'
import FileField from './ui/FileField'
import useFilePreview from '../hooks/useFilePreview'
import { PLATFORMS, REQUEST_TYPES, type Platform, type RequestType } from '../types'

const NO_PLATFORM = 'Not platform specific'

export type NewRequestInput = {
  type: RequestType
  courierId: string
  platform?: Platform
  notes: string
  attachmentFile?: File
}

type NewRequestFormProps = {
  couriers: { id: string; name: string }[]
  onSubmit: (input: NewRequestInput) => Promise<void>
  onCancel: () => void
}

function NewRequestForm({ couriers, onSubmit, onCancel }: NewRequestFormProps) {
  const [type, setType] = useState<RequestType>(REQUEST_TYPES[0])
  const [courierName, setCourierName] = useState(couriers[0]?.name ?? '')
  const [platform, setPlatform] = useState(NO_PLATFORM)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | undefined>(undefined)
  const attachment = useFilePreview()

  const handleSubmit = async () => {
    const courier = couriers.find((item) => item.name === courierName)
    if (!courier) return

    setSubmitError(undefined)
    setSubmitting(true)
    try {
      await onSubmit({
        type,
        courierId: courier.id,
        platform: platform === NO_PLATFORM ? undefined : (platform as Platform),
        notes: notes.trim(),
        attachmentFile: attachment.file ?? undefined,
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
      <SelectField id="request-type" label="Request type" value={type} onChange={(value) => setType(value as RequestType)} options={REQUEST_TYPES} required />

      {couriers.length > 0 ? (
        <SelectField
          id="request-courier"
          label="Courier"
          value={courierName}
          onChange={setCourierName}
          options={couriers.map((courier) => courier.name)}
          required
        />
      ) : (
        <p className="field-helper">Add a courier first — support requests need to be linked to one.</p>
      )}

      <SelectField id="request-platform" label="Platform" value={platform} onChange={setPlatform} options={[NO_PLATFORM, ...PLATFORMS]} helperText="Optional — leave as-is if the request applies to the courier overall." />

      <div className="field">
        <label htmlFor="request-notes">Notes</label>
        <textarea
          id="request-notes"
          className="textarea-input"
          rows={3}
          value={notes}
          placeholder="Any detail that helps resolve this faster…"
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      <FileField
        id="request-attachment"
        label="Attachment"
        previewUrl={attachment.previewUrl}
        fileName={attachment.file?.name}
        helperText="Optional — a screenshot or photo relevant to this request."
        onSelect={attachment.setFile}
        onClear={attachment.clear}
      />

      {submitError && (
        <p className="field-error" role="alert">
          {submitError}
        </p>
      )}

      <div className="modal-actions">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={submitting || couriers.length === 0}>
          {submitting ? 'Adding…' : 'Add to queue'}
        </Button>
      </div>
    </form>
  )
}

export default NewRequestForm
