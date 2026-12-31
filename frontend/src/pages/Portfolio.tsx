/**
 * 포트폴리오 — 보유 수량과 평균 단가로 손익과 비중을 계산한다. 입력한 내용은 이 브라우저에만 저장한다.
 * The portfolio values holdings from quantity and average price. What the user enters stays in this browser.
 *
 * 원화 합계는 상단 스트립과 같은 원/달러 환율을 쓴다. 환율이 없으면 통화를 섞어 더하지 않고 나눠 보인다.
 * Won totals use the market strip's USD/KRW rate; without one, currencies are shown apart rather than added together.
 */
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import { useOverview, useQuotes } from '../api/queries.ts'
import type { Quote } from '../api/types.ts'
import { DataNotice } from '../components/common/DataNotice.tsx'
import { PageHeading } from '../components/common/PageHeading.tsx'
import { Panel } from '../components/common/Panel.tsx'
import { PanelError } from '../components/common/PanelError.tsx'
import { Spinner } from '../components/common/Spinner.tsx'
import { AlertsPanel } from '../components/portfolio/AlertsPanel.tsx'
import { HoldingForm } from '../components/portfolio/HoldingForm.tsx'
import { HoldingsTable } from '../components/portfolio/HoldingsTable.tsx'
import { useAlerts } from '../lib/alertsStore.ts'
import { changeClass, formatPct, type Currency } from '../lib/format.ts'
import { sectorLabel } from '../lib/labels.ts'
import { money, type PortfolioRow, signedMoney, type Totals, valuate } from '../lib/portfolio.ts'
import { type Holding, portfolioStore, removeHolding, useHoldings } from '../lib/portfolioStore.ts'

export default function Portfolio() {
  const holdings = useHoldings()
  const alerts = useAlerts()
  const needed = holdings.length > 0 || alerts.length > 0
  const us = useQuotes('us', { enabled: needed })
  const kr = useQuotes('kr', { enabled: needed })
  const overview = useOverview()
  const client = useQueryClient()
  const [editing, setEditing] = useState<Quote | null>(null)
  const [undo, setUndo] = useState<{ name: string; holdings: Holding[] } | null>(null)

  const quotes = useMemo(() => [...(us.data ?? []), ...(kr.data ?? [])], [us.data, kr.data])
  const rate = overview.data?.indicators.find((item) => item.symbol === 'KRW=X')?.value ?? null
  const result = useMemo(() => valuate(holdings, quotes, rate), [holdings, quotes, rate])
  const loading = us.isLoading || kr.isLoading
  const error = us.error ?? kr.error
  const retry = () => void client.invalidateQueries({ queryKey: ['quotes'] })
  const hasUsd = result.byCurrency.USD !== undefined

  const remove = (row: PortfolioRow) => {
    setUndo({ name: row.quote?.name_ko?.trim() || row.quote?.name || row.symbol, holdings: portfolioStore.get() })
    removeHolding(row.symbol)
    if (editing?.symbol === row.symbol) setEditing(null)
  }

  return (
    <>
      <PageHeading eyebrow="PORTFOLIO" title="포트폴리오" description="보유 종목의 손익과 비중. 입력한 내용은 이 브라우저에만 저장됩니다" />
      <div className="menu-stack">
        {holdings.length > 0 && result.rows.some((row) => row.quote !== null) && (
          <Panel eyebrow="SUMMARY" title="평가 요약">
            <Summary total={result.total} byCurrency={result.byCurrency} />
            {result.total === null ? (
              <p className="panel-note">원/달러 환율을 받지 못해 통화별로 나눠 보여 줍니다</p>
            ) : hasUsd && rate !== null && (
              <p className="panel-note">
                달러 종목은 현재 환율 <span className="mono">{rate.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>원으로 환산했습니다. 매수 이후의 환율 변동은 손익에 포함하지 않습니다.
              </p>
            )}
            {!loading && result.missing.length > 0 && <p className="panel-note">시세를 받지 못한 종목은 합계에서 뺐습니다: {result.missing.join(', ')}</p>}
          </Panel>
        )}
        <Panel eyebrow="HOLDINGS" title="보유 종목" flush>
          <HoldingForm holdings={holdings} editing={editing} onDone={() => { setEditing(null); setUndo(null) }} />
          {undo !== null && (
            <div className="pick-bar" role="status">
              <span>{undo.name} 종목을 삭제했습니다</span>
              <button type="button" className="btn" onClick={() => { portfolioStore.set(undo.holdings); setUndo(null) }}>되돌리기</button>
            </div>
          )}
          {quotes.length > 0 && <DataNotice error={error} onRetry={retry} />}
          {holdings.length === 0 ? (
            <div className="empty panel-pad quote-empty">
              <p>아직 등록한 종목이 없습니다</p>
              <p>종목을 고르고 수량과 평균 단가를 입력하면 손익과 비중을 계산합니다.</p>
            </div>
          ) : quotes.length === 0 && loading ? (
            <div className="panel-pad"><Spinner /></div>
          ) : (
            <>
              {quotes.length === 0 && error !== null && <PanelError onRetry={retry} message="시세를 불러오지 못했습니다" />}
              <HoldingsTable rows={result.rows} onEdit={(row) => setEditing(row.quote)} onRemove={remove} />
            </>
          )}
        </Panel>
        <div className="portfolio-grid">
          {result.total !== null && (
            <>
              <Panel eyebrow="BY STOCK" title="종목별 비중">
                <Weights
                  items={result.rows.filter((row) => row.weight !== null).sort((a, b) => b.weight! - a.weight!)
                    .map((row) => ({ key: row.symbol, name: row.quote!.name_ko?.trim() || row.quote!.name, weight: row.weight!, value: row.valueKrw! }))}
                />
              </Panel>
              <Panel eyebrow="BY SECTOR" title="업종별 비중">
                <Weights items={result.sectors.map((item) => ({ key: item.sector, name: sectorLabel(item.sector), weight: item.weight, value: item.value }))} />
              </Panel>
            </>
          )}
          <AlertsPanel alerts={alerts} quotes={quotes} />
        </div>
      </div>
    </>
  )
}

const CURRENCY_NAME: Record<Currency, string> = { KRW: '원', USD: '달러' }

function Summary({ total, byCurrency }: { total: Totals | null; byCurrency: Partial<Record<Currency, Totals>> }) {
  if (total !== null) return <TotalsRow totals={total} currency="KRW" suffix="" />
  return (['USD', 'KRW'] as const).map((currency) => {
    const totals = byCurrency[currency]
    return totals === undefined ? null : <TotalsRow key={currency} totals={totals} currency={currency} suffix={` (${CURRENCY_NAME[currency]})`} />
  })
}

function TotalsRow({ totals, currency, suffix }: { totals: Totals; currency: Currency; suffix: string }) {
  const before = totals.value - totals.today
  const cells: { label: string; value: string; pct?: number; tone?: string }[] = [
    { label: '평가금액', value: money(totals.value, currency) },
    { label: '투자원금', value: money(totals.cost, currency) },
    { label: '평가손익', value: signedMoney(totals.profit, currency), pct: totals.profitPct, tone: changeClass(totals.profit) },
    { label: '오늘 손익', value: signedMoney(totals.today, currency), pct: before > 0 ? (totals.today / before) * 100 : 0, tone: changeClass(totals.today) },
  ]
  return (
    <div className="stat-grid portfolio-stats">
      {cells.map((cell) => (
        <div key={cell.label} className="stat">
          <span className="stat-label">{cell.label + suffix}</span>
          <span className={cell.tone === undefined ? 'stat-value' : `stat-value ${cell.tone}`}>
            {cell.value}
            {cell.pct !== undefined && <span className="cell-sub">{formatPct(cell.pct)}</span>}
          </span>
        </div>
      ))}
    </div>
  )
}

function Weights({ items }: { items: { key: string; name: string; weight: number; value: number }[] }) {
  return (
    <ul className="weights">
      {items.map((item) => (
        <li key={item.key} title={money(item.value, 'KRW')}>
          <span className="weights-name">{item.name}</span>
          <span className="weights-track"><span style={{ width: `${item.weight.toFixed(1)}%` }} /></span>
          <span className="mono">{item.weight.toFixed(1)}%</span>
        </li>
      ))}
    </ul>
  )
}
