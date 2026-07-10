type TextFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'tel' | 'password'
  required?: boolean
  placeholder?: string
  helperText?: string
  error?: string
  autoComplete?: string
  list?: string
}

function TextField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
  helperText,
  error,
  autoComplete,
  list,
}: TextFieldProps) {
  const describedBy = error ? `${id}-error` : helperText ? `${id}-helper` : undefined

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required-mark"> *</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        list={list}
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        className={`text-input ${error ? 'field-invalid' : ''}`}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${id}-helper`} className="field-helper">
          {helperText}
        </p>
      ) : null}
    </div>
  )
}

export default TextField
