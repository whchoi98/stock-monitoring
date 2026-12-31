/**
 * 실적과 경제지표 일정을 한국 날짜로 묶는다. 미국 장 마감 뒤 발표는 한국 날짜로 다음 날이다.
 * Earnings and economic releases grouped by the date in Seoul; a US after-close release falls on the next day there.
 */
import type { EconomicEvent, Market, Quote, StockMetrics } from '../api/types.ts'

const DAY_MS = 86_400_000
const KST_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' })
const DAY_LABEL = new Intl.DateTimeFormat('ko-KR', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'short' })

/** ISO → 서울 날짜 `YYYY-MM-DD` / ISO to the date in Seoul */
export function kstDay(iso: string): string | null {
  const at = Date.parse(iso)
  return Number.isNaN(at) ? null : KST_DAY.format(at)
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)
}

/** `1월 8일 (금)` */
export function dayLabel(day: string): string {
  return DAY_LABEL.format(Date.parse(day))
}

export function relativeDay(day: string, now: number): string {
  const days = daysBetween(KST_DAY.format(now), day)
  if (days === 0) return '오늘'
  return days === 1 ? '내일' : `${days}일 뒤`
}

export interface EarningsItem {
  symbol: string
  name: string
  market: Market
  at: string
  day: string
  /** 회사가 확정하지 않은 Yahoo의 추정일 / Yahoo's estimate, not confirmed by the company */
  estimated: boolean
}

/** 앞으로의 실적 발표 — 날짜순, 같은 날은 시세 목록 순서 / Upcoming earnings by date, then in quote order */
export function earningsOf(quotes: readonly Quote[], metrics: readonly StockMetrics[], now: number): EarningsItem[] {
  const today = KST_DAY.format(now)
  const bySymbol = new Map(metrics.map((item) => [item.symbol, item]))
  return quotes.flatMap((quote) => {
    const found = bySymbol.get(quote.symbol)
    const day = found?.earnings_at == null ? null : kstDay(found.earnings_at)
    if (found?.earnings_at == null || day === null || day < today) return []
    return [{
      symbol: quote.symbol, name: quote.name_ko?.trim() || quote.name, market: quote.market,
      at: found.earnings_at, day, estimated: found.earnings_estimated,
    }]
  }).sort((a, b) => a.day.localeCompare(b.day))
}

export interface AgendaDay {
  day: string
  events: EconomicEvent[]
  earnings: EarningsItem[]
}

/** 오늘부터 `days`일 안의 일정. 이미 발표된 지표는 결과 목록이 맡는다 / Today through `days` ahead; published releases belong to the results */
export function agenda(events: readonly EconomicEvent[], earnings: readonly EarningsItem[], now: number, days: number): AgendaDay[] {
  const today = KST_DAY.format(now)
  const byDay = new Map<string, AgendaDay>()
  const dayOf = (day: string | null): AgendaDay | null => {
    if (day === null || day < today || daysBetween(today, day) > days) return null
    const found = byDay.get(day) ?? { day, events: [], earnings: [] }
    byDay.set(day, found)
    return found
  }
  for (const event of events) if (event.actual === null) dayOf(kstDay(event.at))?.events.push(event)
  for (const item of earnings) dayOf(item.day)?.earnings.push(item)
  for (const { events: list } of byDay.values()) list.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day))
}

/** 발표된 결과, 최근 것부터 / Published results, newest first */
export function recentResults(events: readonly EconomicEvent[]): EconomicEvent[] {
  return events.filter((event) => event.actual !== null).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

/** 배율이 붙은 단위를 읽는 수로 바꾸는 법: 곱할 값과 뒤에 붙일 말 / How a scaled unit reads: the factor and the suffix */
const SCALED_UNITS: Record<string, [factor: number, suffix: string]> = {
  '천 명': [1000, '명'],
  '백만 채': [100, '만채'],
  '십억 달러': [10, '억달러'],
}

/** 지표 값과 단위. "181천 명"처럼 읽기 어려운 단위는 "181,000명"으로 푼다 / A release's value and unit; scaled units are spelled out */
export function formatReading(value: number | null, unit: string): string {
  if (value === null || !Number.isFinite(value)) return '—'
  const scaled = SCALED_UNITS[unit]
  if (scaled !== undefined) return `${(value * scaled[0]).toLocaleString('en-US', { maximumFractionDigits: 1 })}${scaled[1]}`
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 3 })}${unit}`
}
