/**
 * 미국 국채 수익률 곡선 — 만기 네 개를 같은 간격으로 놓고 값을 점 위에 적는다. 간격이 실제 기간에 비례하지 않는다.
 * The US Treasury yield curve: four maturities evenly spaced (not to scale in time), each point labelled with its value.
 */
import type { GlobalAsset } from '../../api/types.ts'

export function YieldCurve({ rates }: { rates: readonly GlobalAsset[] }) {
  if (rates.length < 2) return null
  const values = rates.map((rate) => rate.value)
  const low = Math.min(...values)
  const span = Math.max(...values) - low || 1
  // 이름표 자리를 위아래에 남긴다 / Leave room for the labels above and below
  const points = rates.map((rate, index) => ({
    rate, x: ((index + 0.5) / rates.length) * 100, y: 76 - ((rate.value - low) / span) * 44,
  }))
  const summary = rates.map((rate) => `${rate.name} ${rate.value.toFixed(3)}%`).join(', ')
  return (
    <div className="curve" role="img" aria-label={`수익률 곡선: ${summary}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="curve-line" d={`M${points.map(({ x, y }) => `${x},${y}`).join('L')}`} />
      </svg>
      {points.map(({ rate, x, y }) => (
        <span key={rate.symbol} className="curve-point" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true">
          <span className="curve-value mono">{rate.value.toFixed(2)}</span>
        </span>
      ))}
    </div>
  )
}
