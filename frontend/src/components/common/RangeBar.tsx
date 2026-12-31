/**
 * 52주 범위 안의 위치를 표시하는 작은 막대. 범위를 모르면 대시만 낸다.
 * A small bar placing a value inside its 52-week range; a dash when the range is unknown.
 */
export interface RangeBarProps {
  /** 0(최저가)~1(최고가) / 0 at the low, 1 at the high */
  position: number | null
}

export function RangeBar({ position }: RangeBarProps) {
  if (position === null) return <span className="range-empty">—</span>
  const percent = Math.round(Math.min(1, Math.max(0, position)) * 100)
  return (
    <span className="range-track range-mini" role="img" aria-label={`52주 범위의 ${percent}% 위치`} title={`52주 최저가 0%, 최고가 100% 기준 ${percent}%`}>
      <span className="range-marker" style={{ left: `${percent}%` }} />
    </span>
  )
}
