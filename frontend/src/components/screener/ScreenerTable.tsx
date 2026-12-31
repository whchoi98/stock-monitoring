/**
 * 종목 찾기 결과 표 — 열 머리로 정렬하고, 왼쪽 체크박스로 비교할 종목을 고른다.
 * The screener's results: sort by a column head, pick stocks to compare with the checkbox on the left.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import type { Market } from '../../api/types.ts'
import { MAX_COMPARE } from '../../lib/compare.ts'
import { changeClass, formatMarketCap, formatPct, formatPrice } from '../../lib/format.ts'
import { sectorLabel } from '../../lib/labels.ts'
import { ratingLabel, type ScreenerRow, type ScreenerSort, type ScreenerSortKey } from '../../lib/screener.ts'
import { RangeBar } from '../common/RangeBar.tsx'

interface Column {
  key: ScreenerSortKey
  label: string
  market?: Market
  /** 열이 뜻하는 것 / What the column means */
  title?: string
}

const COLUMNS: readonly Column[] = [
  { key: 'price', label: '현재가' },
  { key: 'change', label: '등락률' },
  { key: 'position', label: '52주 위치', title: '왼쪽 끝이 52주 최저가, 오른쪽 끝이 최고가' },
  { key: 'volumeRatio', label: '거래량 배율', title: '3개월 평균 거래량과 비교한 배율' },
  { key: 'dividend', label: '배당수익률', title: '마지막 배당을 1년으로 환산한 값' },
  { key: 'pe', label: 'PER', market: 'us' },
  { key: 'rating', label: '의견', title: '애널리스트 평균 의견, 1 적극 매수부터 5 매도' },
  { key: 'marketCap', label: '시가총액' },
]

const DASH = '—'
/** 아직 도착하지 않은 값. 값이 없다는 뜻의 대시와 구분한다 / A value still on its way, as opposed to the dash for a missing one */
const PENDING = '…'
const METRIC_KEYS: ReadonlySet<ScreenerSortKey> = new Set(['position', 'volumeRatio', 'dividend', 'pe', 'rating'])
const fixed = (value: number | null | undefined, digits: number, unit = '') => (value == null ? DASH : `${value.toFixed(digits)}${unit}`)

export interface ScreenerTableProps {
  rows: readonly ScreenerRow[]
  market: Market
  /** 지표를 기다리는 중 / The metrics are still loading */
  pending: boolean
  sort: ScreenerSort
  onSort: (sort: ScreenerSort) => void
  selected: readonly string[]
  onToggle: (symbol: string) => void
}

export function ScreenerTable({ rows, market, pending, sort, onSort, selected, onToggle }: ScreenerTableProps) {
  const columns = COLUMNS.filter((column) => column.market === undefined || column.market === market)
  const full = selected.length >= MAX_COMPARE

  const head = (key: ScreenerSortKey, label: string, title: string | undefined, className: string) => {
    const active = sort.key === key
    // 같은 열은 방향만 뒤집는다. 이름은 사전순, 숫자는 큰 값부터 / The same column flips; names start A to Z, numbers largest first
    const next = active ? (sort.direction === 'asc' ? 'desc' : 'asc') : key === 'name' ? 'asc' : 'desc'
    return (
      <th key={key} scope="col" className={className} title={title} aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button type="button" className="th-sort" onClick={() => onSort({ key, direction: next })}>
          {label}
          {active && <span aria-hidden="true">{sort.direction === 'asc' ? ' ↑' : ' ↓'}</span>}
        </button>
      </th>
    )
  }

  return (
    <div className="table-scroll quotes-scroll">
      <table className="data-table screener-table" aria-busy={pending}>
        <caption className="sr-only">조건에 맞는 종목</caption>
        <thead>
          <tr>
            {head('name', '종목', undefined, 'cell-pin')}
            {columns.map((column) => head(column.key, column.label, column.title, 'cell-number'))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ quote, metrics, position, volumeRatio }) => {
            const name = quote.name_ko?.trim() || quote.name
            const checked = selected.includes(quote.symbol)
            const cells: Record<ScreenerSortKey, ReactNode> = {
              name: null,
              price: formatPrice(quote.price, quote.currency),
              change: <span className={changeClass(quote.change_pct)}>{formatPct(quote.change_pct)}</span>,
              position: <RangeBar position={position} />,
              volumeRatio: fixed(volumeRatio, 1, '배'),
              dividend: fixed(metrics?.dividend_yield, 2, '%'),
              pe: fixed(metrics?.pe_ratio, 1),
              rating: metrics?.analyst_rating == null ? DASH : (
                <span title={`평균 ${metrics.analyst_rating.toFixed(1)}`}>{ratingLabel(metrics.analyst_rating)}</span>
              ),
              marketCap: formatMarketCap(quote.market_cap, quote.currency),
            }
            return (
              <tr key={quote.symbol}>
                <th scope="row" className="cell-pin">
                  <span className="pick">
                    <input
                      type="checkbox"
                      aria-label={`${name} 비교에 추가`}
                      checked={checked}
                      disabled={!checked && full}
                      onChange={() => onToggle(quote.symbol)}
                    />
                    <span className="pick-stock">
                      <Link to={`/stocks/${encodeURIComponent(quote.symbol)}`}>{name}</Link>
                      <span className="pick-meta">
                        <span className="mono">{quote.symbol}</span>
                        {quote.sector !== '' && <span>{sectorLabel(quote.sector)}</span>}
                      </span>
                    </span>
                  </span>
                </th>
                {columns.map((column) => (
                  <td key={column.key} className={column.key === 'rating' ? 'cell-text' : 'cell-number'}>{pending && METRIC_KEYS.has(column.key) ? PENDING : cells[column.key]}</td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
