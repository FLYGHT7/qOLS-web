import { useState, useEffect, useRef } from 'react'

interface Props {
  label: string
  value: number
  unit?: string
  onChange: (v: number) => void
  step?: number
  min?: number
  disabled?: boolean
  stacked?: boolean
  /** The field may be left empty: `value` NaN shows blank, and erasing it reports NaN. */
  clearable?: boolean
}

const show = (v: number) => (Number.isNaN(v) ? '' : String(v))

export default function NumInput({ label, value, unit, onChange, step = 1, min, disabled, stacked, clearable }: Props) {
  const [text, setText] = useState(show(value))
  const focused = useRef(false)

  // Sync from parent only when not actively editing
  useEffect(() => {
    if (!focused.current) setText(show(value))
  }, [value])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    setText(raw)
    const parsed = parseFloat(raw)
    if (!isNaN(parsed)) onChange(parsed)
    else if (clearable && raw.trim() === '') onChange(NaN)
  }

  function handleBlur() {
    focused.current = false
    const parsed = parseFloat(text)
    if (isNaN(parsed)) {
      setText(show(value))
    } else {
      setText(String(parsed))
      onChange(parsed)
    }
  }

  const input = (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      disabled={disabled}
      onChange={handleChange}
      onFocus={() => { focused.current = true }}
      onBlur={handleBlur}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp') { e.preventDefault(); const v = (parseFloat(text) || 0) + step; setText(String(v)); onChange(v) }
        if (e.key === 'ArrowDown') { e.preventDefault(); const v = (parseFloat(text) || 0) - step; if (min === undefined || v >= min) { setText(String(v)); onChange(v) } }
      }}
      className={`field text-right tabular-nums ${stacked ? 'w-full' : 'w-28'}`}
    />
  )

  if (stacked) {
    return (
      <label className="flex flex-col gap-0.5 text-xs">
        <span className="truncate text-neutral-300">
          {label}{unit ? ` (${unit})` : ''}
        </span>
        {input}
      </label>
    )
  }

  return (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-neutral-300">{label}</span>
      <span className="flex items-center gap-1">
        {input}
        {unit && <span className="w-4 text-neutral-400">{unit}</span>}
      </span>
    </label>
  )
}
