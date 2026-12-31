/**
 * 종목 찾기 — 미리 정한 조건으로 100종목을 좁힌다. 시장과 조건은 주소에 남아 공유하거나 되돌아올 수 있다.
 * The screener narrows a market's hundred stocks by preset. Market and preset live in the address, so a view can be
 * shared or returned to.
 */
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useMetrics, useQuotes } from '../api/queries.ts'
import type { Market } from '../api/types.ts'
import { AsOfBadge } from '../components/common/AsOfBadge.tsx'
import { DataNotice } from '../components/common/DataNotice.tsx'
import { PageHeading } from '../components/common/PageHeading.tsx'
import { Panel } from '../components/common/Panel.tsx'
import { PanelError } from '../components/common/PanelError.tsx'
import { Segmented } from '../components/common/Segmented.tsx'
import { Spinner } from '../components/common/Spinner.tsx'
import { ScreenerTable } from '../components/screener/ScreenerTable.tsx'
import { toSearch } from '../lib/compare.ts'
import { METRICS_CYCLE_MS } from '../lib/freshness.ts'
import { sectorLabel } from '../lib/labels.ts'
import { MARKET_LABEL } from '../lib/markets.ts'
import { quoteSectors } from '../lib/quoteFilter.ts'
import { buildRows, filterRows, presetCounts, presetFor, presetsFor, sortRows, type ScreenerSort } from '../lib/screener.ts'

const MARKETS: { value: Market; label: string }[] = [{ value: 'us', label: MARKET_LABEL.us }, { value: 'kr', label: MARKET_LABEL.kr }]

export default function Screener() {
  const [params, setParams] = useSearchParams()
  const market: Market = params.get('market') === 'kr' ? 'kr' : 'us'
  const preset = presetFor(params.get('p'), market)
  const quotes = useQuotes(market)
  const metrics = useMetrics(market)
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState('')
  // 사용자가 정렬을 바꾸기 전에는 조건이 정한 순서를 쓴다 / Until the user sorts, the preset decides the order
  const [sort, setSort] = useState<ScreenerSort | null>(null)
  const [selected, setSelected] = useState<string[]>([])

  const rows = useMemo(() => buildRows(quotes.data ?? [], metrics.data ?? []), [quotes.data, metrics.data])
  const counts = useMemo(() => presetCounts(rows, market), [rows, market])
  const visible = useMemo(
    () => sortRows(filterRows(rows.filter(preset.match), { query, sector }), sort ?? preset.sort),
    [rows, preset, query, sector, sort],
  )

  const go = (changes: { market?: Market; preset?: string }) => {
    const next = new URLSearchParams(params)
    if (changes.market !== undefined) {
      if (changes.market === 'us') next.delete('market')
      else next.set('market', changes.market)
      setSector('')
    }
    if (changes.preset !== undefined) {
      if (changes.preset === 'all') next.delete('p')
      else next.set('p', changes.preset)
    }
    setSort(null)
    setParams(next)
  }
  const toggle = (symbol: string) =>
    setSelected((list) => (list.includes(symbol) ? list.filter((item) => item !== symbol) : [...list, symbol]))

  const retryQuotes = () => void client.invalidateQueries({ queryKey: ['quotes', market] })
  const retryMetrics = () => void client.invalidateQueries({ queryKey: ['metrics', market] })
  const hasQuotes = quotes.data !== undefined && quotes.data.length > 0
  // 지표 없이는 판정할 수 없는 조건을 "없음"으로 보이지 않는다 / Never show "no match" for a preset that cannot be judged yet
  const blocked = preset.needsMetrics && metrics.data === undefined

  return (
    <>
      <PageHeading eyebrow="STOCK SCREENER" title="종목 찾기" description="실시간 시세와 52주 범위, 평균 거래량, 배당으로 종목을 고릅니다">
        <div className="workspace-controls">
          <Segmented label="시장 선택" options={MARKETS} value={market} onChange={(next) => go({ market: next })} />
        </div>
      </PageHeading>

      <Panel
        eyebrow="SCREENER"
        title={`${MARKET_LABEL[market]} 종목 조건`}
        action={<AsOfBadge asOf={metrics.asOf} cycleMs={METRICS_CYCLE_MS} />}
        flush
      >
        <div className="presets" role="group" aria-label="조건 선택">
          {presetsFor(market).map((item) => {
            const known = hasQuotes && (!item.needsMetrics || metrics.data !== undefined)
            return (
              <button
                key={item.key}
                type="button"
                className={item === preset ? 'preset preset-active' : 'preset'}
                aria-pressed={item === preset}
                onClick={() => go({ preset: item.key })}
              >
                {item.label}
                {known && <span className="preset-count">{counts.get(item.key)}</span>}
              </button>
            )
          })}
        </div>

        <div className="filter-bar">
          <p className="filter-rule">{preset.rule}</p>
          <label className="quote-field">
            <span>종목 이름</span>
            <input
              className="filter-input" type="search" placeholder="심볼 · 한글 · 초성 · 영문"
              value={query} onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="quote-field">
            <span>업종</span>
            <select className="filter-input" value={sector} onChange={(event) => setSector(event.target.value)}>
              <option value="">전체 업종</option>
              {quoteSectors(quotes.data ?? []).map((value) => <option key={value} value={value}>{sectorLabel(value)}</option>)}
            </select>
          </label>
        </div>

        {selected.length > 0 && (
          <div className="pick-bar" role="status">
            <span>{selected.length === 1 ? '한 종목을 더 고르면 비교할 수 있습니다' : `${selected.length}종목을 골랐습니다`}</span>
            {selected.length > 1 && <Link className="btn btn-primary" to={`/compare?${toSearch(selected)}`}>{selected.length}종목 비교하기</Link>}
            <button type="button" className="btn btn-ghost" onClick={() => setSelected([])}>선택 해제</button>
          </div>
        )}

        {hasQuotes && <DataNotice error={quotes.error} onRetry={retryQuotes} />}
        {/* 지표 열이 대시만 남는 이유를 알린다. 조건이 지표를 쓰면 아래에서 표 대신 알린다 / Explains why the metric columns hold only dashes; a preset that needs them says so in place of the table */}
        {hasQuotes && !blocked && metrics.error !== null && metrics.data === undefined && (
          <PanelError onRetry={retryMetrics} message="종목 지표를 불러오지 못했습니다" />
        )}
        {!hasQuotes ? (
          quotes.error !== null
            ? <PanelError onRetry={retryQuotes} message="시세를 불러오지 못했습니다" />
            : <div className="panel-pad"><Spinner /></div>
        ) : blocked ? (
          metrics.error !== null
            ? <PanelError onRetry={retryMetrics} message="종목 지표를 불러오지 못했습니다" />
            : <div className="panel-pad"><Spinner /></div>
        ) : visible.length === 0 ? (
          <div className="empty panel-pad quote-empty">
            <p>조건에 맞는 종목이 없습니다</p>
            <p>다른 조건을 고르거나 이름과 업종 필터를 지워 보세요.</p>
          </div>
        ) : (
          <ScreenerTable rows={visible} market={market} pending={metrics.data === undefined && metrics.error === null} sort={sort ?? preset.sort} onSort={setSort} selected={selected} onToggle={toggle} />
        )}
      </Panel>
    </>
  )
}
