/**
 * 종목 비교 — 최대 다섯 종목의 등락률 곡선과 지표를 나란히 놓는다. 종목과 기간은 주소에 있어 그대로 공유할 수 있다.
 * Compares up to five stocks: rebased return lines and metrics side by side. Stocks and period live in the address.
 *
 * 차트와 상세는 종목 화면과 같은 쿼리 키를 쓰므로 이미 본 종목은 다시 조회하지 않는다.
 * Charts and details share the stock screen's query keys, so a stock already viewed is not fetched again.
 */
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { ApiError } from '../api/client.ts'
import { useCharts, useMetrics, useStocks } from '../api/queries.ts'
import type { ChartPeriod } from '../api/types.ts'
import { DataNotice } from '../components/common/DataNotice.tsx'
import { PageHeading } from '../components/common/PageHeading.tsx'
import { Panel } from '../components/common/Panel.tsx'
import { PanelError } from '../components/common/PanelError.tsx'
import { Segmented } from '../components/common/Segmented.tsx'
import { Spinner } from '../components/common/Spinner.tsx'
import { SymbolSearch } from '../components/common/SymbolSearch.tsx'
import { type ChartLine, CompareChart } from '../components/compare/CompareChart.tsx'
import { CompareTable } from '../components/compare/CompareTable.tsx'
import { ThemePicker } from '../components/compare/ThemePicker.tsx'
import { assignSlots, lateStarters, MAX_COMPARE, normalize, parseSymbols, toSearch } from '../lib/compare.ts'
import { themeGroupFor } from '../lib/compareThemes.ts'
import { changeClass, formatPct } from '../lib/format.ts'
import { useWatchlist } from '../lib/watchlistStore.ts'

// 1주 차트는 비교하기에 점이 너무 적다 / A one-week chart has too few points to compare
const PERIODS: { value: ChartPeriod; label: string }[] = [
  { value: '1m', label: '1개월' }, { value: '3m', label: '3개월' }, { value: '6m', label: '6개월' },
  { value: '1y', label: '1년' }, { value: '5y', label: '5년' },
]
const DEFAULT_PERIOD: ChartPeriod = '3m'

/** `setParams`는 쉼표를 %2C로 바꿔 주소를 읽기 어렵게 만들므로 직접 쓴다 / Written by hand: `setParams` would escape the commas */
function searchOf(symbols: readonly string[], period: ChartPeriod, theme: string | null = null): string {
  return [
    ...(symbols.length > 0 ? [toSearch(symbols)] : []),
    ...(theme !== null ? [`theme=${theme}`] : []),
    ...(period !== DEFAULT_PERIOD ? [`period=${period}`] : []),
  ].join('&')
}

export default function Compare() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const symbols = parseSymbols(params.get('s'))
  const key = symbols.join(',')
  const period = PERIODS.find((item) => item.value === params.get('period'))?.value ?? DEFAULT_PERIOD
  const { symbols: watched } = useWatchlist()

  const go = (nextSymbols: readonly string[], nextPeriod = period) => navigate({ search: searchOf(nextSymbols, nextPeriod) })

  return (
    <>
      <PageHeading eyebrow="STOCK COMPARISON" title="종목 비교" description={`최대 ${MAX_COMPARE}종목의 수익률과 지표를 나란히 봅니다`}>
        {symbols.length > 0 && (
          <div className="workspace-controls">
            <Link className="btn" to={{ search: searchOf([], period) }}>테마 목록</Link>
            <Segmented label="기간 선택" options={PERIODS} value={period} onChange={(next) => go(symbols, next)} />
          </div>
        )}
      </PageHeading>
      {symbols.length === 0 ? (
        <div className="menu-stack">
          <Panel eyebrow="START" title="비교할 종목 고르기">
            <SymbolSearch label="비교할 종목 추가" placeholder="심볼 · 종목명 · 초성으로 추가" onChoose={(quote) => go([quote.symbol])} />
            {watched.length > 1 && (
              <ul className="set-list">
                <li>
                  <button type="button" className="set" onClick={() => go(watched.slice(0, MAX_COMPARE))}>
                    <strong>관심 종목으로 비교</strong>
                    <span>{watched.length > MAX_COMPARE ? `저장한 순서대로 앞의 ${MAX_COMPARE}종목` : `저장한 ${watched.length}종목`}</span>
                  </button>
                </li>
              </ul>
            )}
          </Panel>
          <Panel eyebrow="THEMES" title="테마로 비교" flush>
            <ThemePicker
              group={themeGroupFor(params.get('theme'))}
              onGroup={(group) => navigate({ search: searchOf([], period, group?.key) })}
              onPick={(theme) => go(theme)}
            />
          </Panel>
        </div>
      ) : (
        <Comparison symbols={symbols} symbolKey={key} period={period} onChange={(next) => go(next)} />
      )}
    </>
  )
}

interface ComparisonProps {
  symbols: string[]
  symbolKey: string
  period: ChartPeriod
  onChange: (symbols: string[]) => void
}

function Comparison({ symbols, symbolKey, period, onChange }: ComparisonProps) {
  const charts = useCharts(symbols, period)
  const details = useStocks(symbols)
  const has = (market: string) => details.items.some((item) => item.data?.market === market)
  const us = useMetrics('us', { enabled: has('us') })
  const kr = useMetrics('kr', { enabled: has('kr') })
  const client = useQueryClient()

  // 종목이 바뀔 때만 색 자리를 다시 정한다 / Reassign colour slots only when the stocks change
  const [held, setHeld] = useState(() => ({ key: symbolKey, slots: assignSlots([], symbols) }))
  let slots = held.slots
  if (held.key !== symbolKey) {
    slots = assignSlots(held.slots, symbols)
    setHeld({ key: symbolKey, slots })
  }

  const metrics = new Map([...(us.data ?? []), ...(kr.data ?? [])].map((item) => [item.symbol, item]))
  const items = symbols.map((symbol, index) => {
    const { data: detail, error } = details.items[index]
    const failure = charts.items[index].error ?? error
    return {
      symbol,
      name: detail?.name_ko?.trim() || detail?.name || symbol,
      colour: `var(--series-${slots.indexOf(symbol) + 1})`,
      detail,
      metrics: metrics.get(symbol),
      problem: failure === null ? null : failure instanceof ApiError && failure.status === 404 ? '지원하지 않는 종목' : '불러오지 못함',
    }
  })
  const { normalized, late } = useMemo(() => {
    const loaded = charts.items.flatMap((item) => (item.data === undefined ? [] : [item.data]))
    return { normalized: normalize(loaded), late: lateStarters(loaded) }
  }, [charts.items])
  const lines = new Map<string, ChartLine>(items.map((item) => [item.symbol, item]))
  const last = new Map(normalized.series.map((item) => [item.symbol, item.last]))
  const staleError = charts.items.find((item) => item.data !== undefined && item.error !== null)?.error ?? null

  const retry = () => {
    void client.invalidateQueries({ predicate: ({ queryKey }) => (queryKey[0] === 'chart' || queryKey[0] === 'stock') && symbols.includes(String(queryKey[1])) })
  }

  return (
    <div className="menu-stack">
      <Panel eyebrow="RELATIVE PERFORMANCE" title="상대 수익률">
        <div className="cmp-bar">
          <ul className="cmp-legend" aria-label="비교 중인 종목">
            {items.map((item) => {
              const value = last.get(item.symbol)
              return (
                <li key={item.symbol}>
                  <i style={{ background: item.colour }} />
                  <span className="cmp-legend-name">{item.name}</span>
                  {value !== undefined
                    ? <span className={`mono ${changeClass(value)}`}>{formatPct(value)}</span>
                    : item.problem !== null && <span className="cmp-problem">{item.problem}</span>}
                  <button type="button" className="cmp-remove" aria-label={`${item.name} 빼기`} onClick={() => onChange(symbols.filter((symbol) => symbol !== item.symbol))}>×</button>
                </li>
              )
            })}
          </ul>
          {symbols.length < MAX_COMPARE && (
            <SymbolSearch label="비교할 종목 추가" placeholder="종목 추가" exclude={symbols} onChoose={(quote) => onChange([...symbols, quote.symbol])} />
          )}
        </div>
        <DataNotice error={staleError} onRetry={retry} />
        {normalized.dates.length > 1 ? (
          <>
            <CompareChart data={normalized} lines={lines} />
            <p className="panel-note">
              {normalized.dates[0]} 종가를 0%로 맞춘 등락률입니다.
              {late.length > 0 && ` ${items.filter((item) => late.includes(item.symbol)).map((item) => item.name).join(', ')}의 가격 자료가 이날부터 있어 다른 종목도 여기서 시작합니다.`}
              {' '}통화가 다른 종목은 각자의 통화로 계산하며 환율 변동은 포함하지 않습니다.
            </p>
          </>
        ) : charts.isLoading ? (
          <Spinner />
        ) : (
          <PanelError onRetry={retry} message="차트를 불러오지 못했습니다" />
        )}
      </Panel>
      <Panel eyebrow="SIDE BY SIDE" title="지표 비교" flush>
        {details.items.every((item) => item.data === undefined) ? (
          details.isLoading
            ? <div className="panel-pad"><Spinner /></div>
            : <PanelError onRetry={retry} message="종목 지표를 불러오지 못했습니다" />
        ) : (
          <CompareTable items={items} />
        )}
      </Panel>
    </div>
  )
}
