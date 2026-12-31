/** 보유 종목 표 — 손익은 종목의 통화로 보인다 / The holdings, with profit in each stock's own currency */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { changeClass, formatPct, formatPrice, type Currency } from '../../lib/format.ts'
import { signedMoney, type PortfolioRow } from '../../lib/portfolio.ts'

const DASH = '—'

function signed(value: number | null, currency: Currency | undefined, pct?: number | null): ReactNode {
  if (value === null || currency === undefined) return DASH
  return (
    <span className={changeClass(value)}>
      {signedMoney(value, currency)}
      {pct != null && <span className="cell-sub">{formatPct(pct)}</span>}
    </span>
  )
}

export interface HoldingsTableProps {
  rows: readonly PortfolioRow[]
  onEdit: (row: PortfolioRow) => void
  onRemove: (row: PortfolioRow) => void
}

export function HoldingsTable({ rows, onEdit, onRemove }: HoldingsTableProps) {
  return (
    <div className="table-scroll">
      <table className="data-table holdings-table">
        <caption className="sr-only">보유 종목별 평가</caption>
        <thead>
          <tr>
            <th scope="col" className="cell-pin">종목</th>
            <th scope="col" className="cell-number">수량</th>
            <th scope="col" className="cell-number">평균 단가</th>
            <th scope="col" className="cell-number">현재가</th>
            <th scope="col" className="cell-number">평가손익</th>
            <th scope="col" className="cell-number">오늘</th>
            <th scope="col" className="cell-number">비중</th>
            <th scope="col"><span className="sr-only">관리</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const name = row.quote?.name_ko?.trim() || row.quote?.name || row.symbol
            const currency = row.quote?.currency
            return (
              <tr key={row.symbol}>
                <th scope="row" className="cell-pin">
                  <span className="pick-stock">
                    <Link to={`/stocks/${encodeURIComponent(row.symbol)}`}>{name}</Link>
                    <span className="pick-meta mono">{row.symbol}</span>
                  </span>
                </th>
                <td className="cell-number">{row.quantity.toLocaleString('en-US', { maximumFractionDigits: 6 })}</td>
                <td className="cell-number">{currency === undefined ? row.avgPrice : formatPrice(row.avgPrice, currency)}</td>
                <td className="cell-number">{row.quote === null ? DASH : formatPrice(row.quote.price, row.quote.currency)}</td>
                <td className="cell-number">{signed(row.profit, currency, row.profitPct)}</td>
                <td className="cell-number">{signed(row.today, currency, row.quote?.change_pct)}</td>
                <td className="cell-number">{row.weight === null ? DASH : `${row.weight.toFixed(1)}%`}</td>
                <td className="cell-actions">
                  <button type="button" className="btn btn-ghost" aria-label={`${name} 수정`} disabled={row.quote === null} onClick={() => onEdit(row)}>수정</button>
                  <button type="button" className="btn btn-ghost" aria-label={`${name} 삭제`} onClick={() => onRemove(row)}>삭제</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
