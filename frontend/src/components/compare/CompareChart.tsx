/**
 * 비교 곡선 — 시작일을 0%로 맞춘 선을 한 축에 겹친다. 선 끝에 이름과 값을 직접 붙이고, 가리키면 그날의 값을 보인다.
 * The comparison chart: lines rebased to 0% on one axis, labelled at their ends, with the day's values on hover.
 */
import { type PointerEvent, useState } from 'react'

import { axisTicks, linePath, type Normalized, spreadLabels } from '../../lib/compare.ts'
import { changeClass, formatPct } from '../../lib/format.ts'

export interface ChartLine {
  symbol: string
  name: string
  /** 색 토큰 / The colour token */
  colour: string
}

export interface CompareChartProps {
  data: Normalized
  lines: ReadonlyMap<string, ChartLine>
}

/** 이름표 높이를 그래프 높이로 나눈 비율(%) / A label's height as a share of the plot's, in percent */
const LABEL_GAP = 9

export function CompareChart({ data, lines }: CompareChartProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const { dates, series } = data
  const pad = (data.max - data.min || 1) * 0.06
  const low = data.min - pad
  const high = data.max + pad
  const top = (value: number) => 100 - ((value - low) / (high - low)) * 100
  const left = (index: number) => (dates.length > 1 ? (index / (dates.length - 1)) * 100 : 0)
  const labels = spreadLabels(series.map((item) => top(item.last)), LABEL_GAP)
  const index = hovered === null ? null : Math.min(hovered, dates.length - 1)

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    setHovered(Math.round(ratio * (dates.length - 1)))
  }

  const summary = series.map((item) => `${lines.get(item.symbol)?.name ?? item.symbol} ${formatPct(item.last)}`).join(', ')
  const middle = Math.floor((dates.length - 1) / 2)

  return (
    <div className="cmp-chart">
      <div className="cmp-axis" aria-hidden="true">
        {axisTicks(low, high).map((tick) => <span key={tick} style={{ top: `${top(tick)}%` }}>{tick}%</span>)}
      </div>
      <div
        className="cmp-plot" role="img" aria-label={`${dates[0]}부터 ${dates[dates.length - 1]}까지의 등락률: ${summary}`}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setHovered(null)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {axisTicks(low, high).map((tick) => (
            <line key={tick} className={tick === 0 ? 'cmp-grid cmp-zero' : 'cmp-grid'} x1="0" x2="100" y1={top(tick)} y2={top(tick)} />
          ))}
          {series.map((item) => (
            <path
              key={item.symbol} className="cmp-line" data-symbol={item.symbol} d={linePath(item.values, low, high)}
              style={{ stroke: lines.get(item.symbol)?.colour }}
            />
          ))}
        </svg>
        {index !== null && (
          <>
            <span className="cmp-cross" style={{ left: `${left(index)}%` }} />
            {series.map((item) => {
              const value = item.values[index]
              return value === null ? null : (
                <span
                  key={item.symbol} className="cmp-dot"
                  style={{ left: `${left(index)}%`, top: `${top(value)}%`, background: lines.get(item.symbol)?.colour }}
                />
              )
            })}
            <div className="cmp-tip" data-side={left(index) > 50 ? 'left' : 'right'} style={{ left: `${left(index)}%` }}>
              <span className="cmp-tip-date mono">{dates[index]}</span>
              {series.map((item) => {
                const value = item.values[index]
                return (
                  <span key={item.symbol} className="cmp-tip-row">
                    <i style={{ background: lines.get(item.symbol)?.colour }} />
                    <span>{lines.get(item.symbol)?.name ?? item.symbol}</span>
                    {value === null ? <span>휴장</span> : <span className={`mono ${changeClass(value)}`}>{formatPct(value)}</span>}
                  </span>
                )
              })}
            </div>
          </>
        )}
      </div>
      <ul className="cmp-ends" aria-hidden="true">
        {series.map((item, order) => (
          <li key={item.symbol} style={{ top: `${labels[order]}%` }}>
            <i style={{ background: lines.get(item.symbol)?.colour }} />
            <span className="cmp-end-name">{lines.get(item.symbol)?.name ?? item.symbol}</span>
            <span className={`mono ${changeClass(item.last)}`}>{formatPct(item.last)}</span>
          </li>
        ))}
      </ul>
      <div className="cmp-dates mono" aria-hidden="true">
        <span>{dates[0]}</span>
        {dates.length > 2 && <span>{dates[middle]}</span>}
        <span>{dates[dates.length - 1]}</span>
      </div>
    </div>
  )
}
