/**
 * 하나를 고르는 버튼 묶음 (시장, 기간, 종류). `ScopeTabs`와 같은 `aria-pressed` 방식이다.
 * A pick-one button group (market, period, kind), using the same `aria-pressed` pattern as `ScopeTabs`.
 */
export interface SegmentedProps<T extends string> {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'tab tab-active' : 'tab'}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
