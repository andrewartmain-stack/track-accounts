type SelectFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  required?: boolean
  helperText?: string
}

function SelectField({ id, label, value, onChange, options, required = false, helperText }: SelectFieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required-mark"> *</span>}
      </label>
      <select
        id={id}
        value={value}
        required={required}
        className="select-input"
        aria-describedby={helperText ? `${id}-helper` : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {helperText && (
        <p id={`${id}-helper`} className="field-helper">
          {helperText}
        </p>
      )}
    </div>
  )
}

export default SelectField
