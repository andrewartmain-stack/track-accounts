import { HOT_ROMANIAN_CITIES, ROMANIAN_CITIES } from '../../lib/romanianCities'

type CitySelectProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  helperText?: string
}

function CitySelect({ id, label, value, onChange, helperText }: CitySelectProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="select-input"
        value={value}
        aria-describedby={helperText ? `${id}-helper` : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Select a city</option>
        {ROMANIAN_CITIES.map((city) => (
          <option key={city} value={city}>
            {HOT_ROMANIAN_CITIES.includes(city) ? `🔥 ${city}` : city}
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

export default CitySelect
