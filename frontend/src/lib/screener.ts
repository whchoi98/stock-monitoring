/**
 * 종목 찾기의 조건과 정렬 — 서버가 준 기준값(52주 고저, 이동평균, 평균 거래량)을 실시간 가격과 비교한다.
 * The screener's presets and sorting: server-side reference values (52-week range, averages) compared with the live price.
 *
 * 값이 없으면 null이고 어떤 조건에도 맞지 않는다. 한국 종목은 Yahoo가 PER을 주지 않으므로 PER 조건은 미국에만 있다.
 * A missing value is null and matches no preset. Yahoo has no PE for KR stocks, so that preset exists for the US only.
 */
import type { Market, Quote, StockMetrics } from '../api/types.ts'
import { filterQuotes } from './quoteFilter.ts'

export interface ScreenerRow {
  quote: Quote
  metrics: StockMetrics | null
  /** 52주 최고가 대비 % (0 이하) / Percent from the 52-week high, at most 0 */
  fromHigh: number | null
  /** 52주 최저가 대비 % (0 이상) / Percent from the 52-week low, at least 0 */
  fromLow: number | null
  /** 52주 범위 안의 위치 0~1 / Position within the 52-week range, 0 to 1 */
  position: number | null
  /** 3개월 평균 대비 거래량 배율 / Volume as a multiple of its three-month average */
  volumeRatio: number | null
}

export function buildRows(quotes: readonly Quote[], metrics: readonly StockMetrics[]): ScreenerRow[] {
  const bySymbol = new Map(metrics.map((item) => [item.symbol, item]))
  return quotes.map((quote) => {
    const found = bySymbol.get(quote.symbol) ?? null
    // 기준값은 최대 10분 늦으므로 장중 신고가와 신저가는 현재가로 넓힌다 / The range can lag ten minutes; a new extreme widens it
    const high = found?.week52_high == null ? null : Math.max(found.week52_high, quote.price)
    const low = found?.week52_low == null ? null : Math.min(found.week52_low, quote.price)
    return {
      quote,
      metrics: found,
      fromHigh: high === null ? null : (quote.price / high - 1) * 100,
      fromLow: low === null || low <= 0 ? null : (quote.price / low - 1) * 100,
      position: high === null || low === null || high <= low ? null : (quote.price - low) / (high - low),
      volumeRatio: found?.avg_volume == null || found.avg_volume <= 0 ? null : quote.volume / found.avg_volume,
    }
  })
}

export type ScreenerSortKey =
  | 'name' | 'price' | 'change' | 'position' | 'volumeRatio' | 'dividend' | 'pe' | 'rating' | 'marketCap'

export interface ScreenerSort {
  key: ScreenerSortKey
  direction: 'asc' | 'desc'
}

export interface Preset {
  key: string
  label: string
  /** 화면에 그대로 보이는 조건 설명 / The rule, shown on screen as written */
  rule: string
  /** 종목 지표가 있어야 판정할 수 있다 / Needs the metrics to be judged */
  needsMetrics: boolean
  sort: ScreenerSort
  /** 이 시장에서만 쓴다 / Offered for this market only */
  market?: Market
  match: (row: ScreenerRow) => boolean
}

const atLeast = (value: number | null | undefined, limit: number) => value != null && value >= limit
const atMost = (value: number | null | undefined, limit: number) => value != null && value <= limit

export const PRESETS: readonly Preset[] = [
  {
    key: 'all', label: '전체', rule: '모든 종목을 시가총액이 큰 순서로 보여 줍니다', needsMetrics: false,
    sort: { key: 'marketCap', direction: 'desc' }, match: () => true,
  },
  {
    key: 'gainers', label: '급등', rule: '전일 대비 3% 이상 오른 종목', needsMetrics: false,
    sort: { key: 'change', direction: 'desc' }, match: ({ quote }) => quote.change_pct >= 3,
  },
  {
    key: 'losers', label: '급락', rule: '전일 대비 3% 이상 내린 종목', needsMetrics: false,
    sort: { key: 'change', direction: 'asc' }, match: ({ quote }) => quote.change_pct <= -3,
  },
  {
    key: 'volume', label: '거래량 급증', rule: '거래량이 3개월 평균의 1.5배 이상인 종목', needsMetrics: true,
    sort: { key: 'volumeRatio', direction: 'desc' }, match: (row) => atLeast(row.volumeRatio, 1.5),
  },
  {
    key: 'high', label: '52주 고점 근접', rule: '52주 최고가와 3% 이내인 종목', needsMetrics: true,
    sort: { key: 'position', direction: 'desc' }, match: (row) => atLeast(row.fromHigh, -3),
  },
  {
    key: 'low', label: '52주 저점 근접', rule: '52주 최저가와 5% 이내인 종목', needsMetrics: true,
    sort: { key: 'position', direction: 'asc' }, match: (row) => atMost(row.fromLow, 5),
  },
  {
    key: 'uptrend', label: '상승 추세', rule: '현재가가 50일 평균보다 높고, 50일 평균이 200일 평균보다 높은 종목', needsMetrics: true,
    sort: { key: 'change', direction: 'desc' },
    match: ({ quote, metrics }) =>
      metrics?.ma50 != null && metrics.ma200 != null && quote.price > metrics.ma50 && metrics.ma50 > metrics.ma200,
  },
  {
    key: 'dividend', label: '고배당', rule: '마지막 배당을 1년으로 환산한 수익률이 3% 이상인 종목. 특별배당이 있었으면 실제보다 높게 나옵니다', needsMetrics: true,
    sort: { key: 'dividend', direction: 'desc' }, match: ({ metrics }) => atLeast(metrics?.dividend_yield, 3),
  },
  {
    key: 'value', label: '저PER', rule: '이익이 있고 PER이 15 이하인 종목', needsMetrics: true, market: 'us',
    sort: { key: 'pe', direction: 'asc' }, match: ({ metrics }) => atMost(metrics?.pe_ratio, 15) && atLeast(metrics?.pe_ratio, 0.01),
  },
  {
    key: 'rated', label: '매수 의견', rule: '애널리스트 평균 의견이 2.0 이하인 종목 (1 적극 매수, 5 매도)', needsMetrics: true,
    sort: { key: 'rating', direction: 'asc' }, match: ({ metrics }) => atMost(metrics?.analyst_rating, 2),
  },
]

export function presetsFor(market: Market): Preset[] {
  return PRESETS.filter((preset) => preset.market === undefined || preset.market === market)
}

/** 주소의 조건 — 모르는 값과 이 시장에 없는 조건은 전체로 본다 / The preset in the address; unknown or unavailable means all */
export function presetFor(key: string | null, market: Market): Preset {
  return presetsFor(market).find((preset) => preset.key === key) ?? PRESETS[0]
}

export function presetCounts(rows: readonly ScreenerRow[], market: Market): Map<string, number> {
  return new Map(presetsFor(market).map((preset) => [preset.key, rows.filter(preset.match).length]))
}

export function filterRows(rows: readonly ScreenerRow[], filters: { query: string; sector: string }): ScreenerRow[] {
  const kept = new Set(filterQuotes(rows.map((row) => row.quote), filters))
  return rows.filter((row) => kept.has(row.quote))
}

const textOrder = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' })

function sortValue(row: ScreenerRow, key: ScreenerSortKey): string | number | null {
  switch (key) {
    case 'name': return row.quote.name_ko?.trim() || row.quote.name
    case 'price': return row.quote.price
    case 'change': return row.quote.change_pct
    case 'position': return row.position
    case 'volumeRatio': return row.volumeRatio
    case 'dividend': return row.metrics?.dividend_yield ?? null
    case 'pe': return row.metrics?.pe_ratio ?? null
    case 'rating': return row.metrics?.analyst_rating ?? null
    case 'marketCap': return row.quote.market_cap
  }
}

export function sortRows(rows: readonly ScreenerRow[], { key, direction }: ScreenerSort): ScreenerRow[] {
  return [...rows].sort((a, b) => {
    const left = sortValue(a, key)
    const right = sortValue(b, key)
    // 결측 위치는 방향과 무관하다 / Missing values stay last in either direction
    if (left === null || right === null) return Number(left === null) - Number(right === null)
    const comparison = typeof left === 'number' && typeof right === 'number'
      ? left - right
      : textOrder.compare(String(left), String(right))
    return direction === 'asc' ? comparison : -comparison
  })
}

/** Yahoo의 5단계 의견을 말로 / Yahoo's five-step rating in words */
export function ratingLabel(rating: number): string {
  if (rating <= 1.5) return '적극 매수'
  if (rating <= 2.5) return '매수'
  if (rating <= 3.5) return '중립'
  return rating <= 4.5 ? '비중 축소' : '매도'
}
