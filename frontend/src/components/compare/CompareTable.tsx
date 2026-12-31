/**
 * 지표 비교 표 — 종목을 열로, 지표를 행으로 놓는다. 값이 없으면 대시다.
 * The metrics side by side: stocks as columns, metrics as rows, a dash where a value is missing.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import type { Period, StockDetail, StockMetrics } from '../../api/types.ts'
import { dayLabel, kstDay } from '../../lib/calendar.ts'
import { changeClass, formatMarketCap, formatPct, formatPrice } from '../../lib/format.ts'
import { sectorLabel } from '../../lib/labels.ts'
import { ratingLabel } from '../../lib/screener.ts'
import { RangeBar } from '../common/RangeBar.tsx'

export interface CompareItem {
  symbol: string
  name: string
  colour: string
  detail: StockDetail | undefined
  metrics: StockMetrics | undefined
}

const DASH = '—'
const fixed = (value: number | null | undefined, digits: number, unit = '') =>
  value == null || !Number.isFinite(value) ? DASH : `${value.toFixed(digits)}${unit}`

function signed(value: number | null | undefined): ReactNode {
  return value == null || !Number.isFinite(value) ? DASH : <span className={changeClass(value)}>{formatPct(value)}</span>
}

function position({ price, week52_high, week52_low }: StockDetail): number | null {
  const high = Math.max(week52_high, price)
  const low = Math.min(week52_low, price)
  // 조회하지 못한 고저가는 0이다 / An unavailable high or low arrives as 0
  return week52_low > 0 && high > low ? (price - low) / (high - low) : null
}

function earnings(metrics: StockMetrics | undefined): string {
  const day = metrics?.earnings_at == null ? null : kstDay(metrics.earnings_at)
  if (day === null || day < kstDay(new Date().toISOString())!) return DASH
  return metrics?.earnings_estimated ? `${dayLabel(day)} 예상` : dayLabel(day)
}

const returns = (period: Period) => ({ detail }: CompareItem) => signed(detail?.returns?.[period])

const ROWS: readonly { label: string; cell: (item: CompareItem) => ReactNode }[] = [
  { label: '현재가', cell: ({ detail }) => (detail === undefined ? DASH : `${formatPrice(detail.price, detail.currency)} ${detail.currency}`) },
  { label: '전일 대비', cell: ({ detail }) => signed(detail?.change_pct) },
  { label: '1주 수익률', cell: returns('1w') },
  { label: '1개월 수익률', cell: returns('1m') },
  { label: '3개월 수익률', cell: returns('3m') },
  { label: '1년 수익률', cell: returns('1y') },
  { label: '52주 위치', cell: ({ detail }) => <RangeBar position={detail === undefined ? null : position(detail)} /> },
  { label: '시가총액', cell: ({ detail }) => (detail === undefined ? DASH : formatMarketCap(detail.market_cap, detail.currency)) },
  { label: 'PER', cell: ({ detail }) => fixed(detail?.pe_ratio, 1) },
  { label: 'PBR', cell: ({ detail }) => fixed(detail?.pbr, 1) },
  { label: '배당수익률', cell: ({ detail }) => fixed(detail?.dividend_yield, 2, '%') },
  { label: '베타', cell: ({ detail }) => fixed(detail?.beta, 2) },
  { label: '거래량 배율', cell: ({ detail }) => (detail === undefined || detail.avg_volume <= 0 ? DASH : fixed(detail.volume / detail.avg_volume, 1, '배')) },
  {
    label: '애널리스트 의견',
    cell: ({ metrics }) => (metrics?.analyst_rating == null ? DASH : `${ratingLabel(metrics.analyst_rating)} ${metrics.analyst_rating.toFixed(1)}`),
  },
  { label: '다음 실적 발표', cell: ({ metrics }) => earnings(metrics) },
  { label: '업종', cell: ({ detail }) => (detail === undefined || detail.sector === '' ? DASH : sectorLabel(detail.sector)) },
]

export function CompareTable({ items }: { items: readonly CompareItem[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table compare-table">
        <caption className="sr-only">종목별 지표</caption>
        <thead>
          <tr>
            <th scope="col" className="cell-pin">지표</th>
            {items.map((item) => (
              <th key={item.symbol} scope="col" className="cell-number">
                <span className="cmp-head"><i style={{ background: item.colour }} /><Link to={`/stocks/${encodeURIComponent(item.symbol)}`}>{item.name}</Link></span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="cell-pin">{row.label}</th>
              {items.map((item) => <td key={item.symbol} className="cell-value">{row.cell(item)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="panel-note agenda-note">배당수익률은 마지막 배당을 1년으로 환산한 값입니다. 특별배당이 있었으면 실제보다 높게 나옵니다.</p>
    </div>
  )
}
