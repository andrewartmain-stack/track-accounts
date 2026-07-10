import { useRef } from 'react'
import { Trash, UploadSimple } from '@phosphor-icons/react'

type FileFieldProps = {
  id: string
  label: string
  previewUrl?: string
  fileName?: string
  required?: boolean
  helperText?: string
  onSelect: (file: File) => void
  onClear: () => void
}

function FileField({ id, label, previewUrl, fileName, required = false, helperText, onSelect, onClear }: FileFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required-mark"> *</span>}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/*"
        className="visually-hidden"
        aria-describedby={helperText ? `${id}-helper` : undefined}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onSelect(file)
        }}
      />
      <div className="file-drop">
        {previewUrl ? (
          <div className="file-preview">
            <img src={previewUrl} alt={`${label} preview`} />
            <div className="file-preview-meta">
              <p>{fileName}</p>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove ${label.toLowerCase()}`}
                onClick={() => {
                  onClear()
                  if (inputRef.current) inputRef.current.value = ''
                }}
              >
                <Trash size={16} />
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="file-drop-button" onClick={() => inputRef.current?.click()}>
            <UploadSimple size={18} />
            Upload {label.toLowerCase()}
          </button>
        )}
      </div>
      {helperText && (
        <p id={`${id}-helper`} className="field-helper">
          {helperText}
        </p>
      )}
    </div>
  )
}

export default FileField
