/**
 * 종목 비교 — 주소의 종목 목록과, 시작일을 0%로 맞춘 등락률 곡선.
 * Stock comparison: the symbol list in the address, and return lines that all start at 0%.
 */
import type { ChartData } from '../api/types.ts'
import { canonicalSymbol } from './symbols.ts'

/** 색을 구분할 수 있는 최대 개수 / As many as the palette keeps apart */
export const MAX_COMPARE = 5

export function parseSymbols(raw: string | null): string[] {
  const symbols = (raw ?? '').split(',').map((item) => canonicalSymbol(item.trim().toUpperCase())).filter((item) => item !== '')
  return [...new Set(symbols)].slice(0, MAX_COMPARE)
}

export function toSearch(symbols: readonly string[]): string {
  return `s=${symbols.map(encodeURIComponent).join(',')}`
}

/**
 * 종목마다 색 자리를 유지한다 — 하나를 빼도 나머지의 색은 바뀌지 않고, 새 종목이 빈자리를 쓴다.
 * Each stock keeps its colour slot: removing one never repaints the rest, and a newcomer takes the free slot.
 */
export function assignSlots(previous: readonly (string | null)[], symbols: readonly string[]): (string | null)[] {
  const slots = Array.from({ length: MAX_COMPARE }, (_, index) => {
    const held = previous[index] ?? null
    return held !== null && symbols.includes(held) ? held : null
  })
  for (const symbol of symbols) {
    if (!slots.includes(symbol)) slots[slots.indexOf(null)] = symbol
  }
  return slots
}

export interface NormalizedSeries {
  symbol: string
  /** `dates`와 같은 길이의 등락률(%). 그 시장이 쉰 날은 null / Percent change per date; null on that market's holiday */
  values: (number | null)[]
  last: number
}

export interface Normalized {
  dates: string[]
  series: NormalizedSeries[]
  min: number
  max: number
}

/**
 * 모든 종목이 값을 가진 첫날을 0%로 맞춘다. 두 시장의 휴장일이 달라 날짜는 합집합을 쓰고, 첫날에 쉰 시장은 직전 종가가 기준이다.
 * Every line starts at 0% on the first day all of them cover. Dates are the union, since the two markets close on
 * different days; a market shut on that first day starts from its previous close.
 */
export function normalize(charts: readonly ChartData[]): Normalized {
  const usable = charts.filter((chart) => chart.candles.length > 0)
  if (usable.length === 0) return { dates: [], series: [], min: 0, max: 0 }

  const start = usable.map((chart) => chart.candles[0].time).reduce((latest, time) => (time > latest ? time : latest))
  const dates = [...new Set(usable.flatMap((chart) => chart.candles.map((candle) => candle.time)))].filter((time) => time >= start).sort()
  let min = 0
  let max = 0
  const series = usable.map((chart) => {
    const closes = new Map(chart.candles.map((candle) => [candle.time, candle.close]))
    // 첫 캔들이 시작일 이전이므로 기준 종가는 항상 있다 / The first candle is on or before the start, so a base always exists
    const base = chart.candles.findLast((candle) => candle.time <= start)?.close ?? chart.candles[0].close
    let last = 0
    const values = dates.map((date, index) => {
      const close = closes.get(date)
      if (close === undefined) return index === 0 ? 0 : null
      last = (close / base - 1) * 100
      min = Math.min(min, last)
      max = Math.max(max, last)
      return last
    })
    return { symbol: chart.symbol, values, last }
  })
  return { dates, series, min, max }
}

/** 두 시장의 연휴가 겹쳐도 넘지 않는 날수 / Longer than any holiday gap between the two markets */
const HOLIDAY_GAP_MS = 10 * 86_400_000

/**
 * 뒤늦게 상장해 비교 시작일을 늦춘 종목들 — `normalize`는 모두가 값을 가진 첫날부터 그리므로 나머지의 앞 기간이 잘린다.
 * The stocks whose late listing moved the start: `normalize` begins on the first day all of them cover, cutting the rest short.
 */
export function lateStarters(charts: readonly ChartData[]): string[] {
  const starts = charts.flatMap(({ symbol, candles }) => (candles.length === 0 ? [] : [{ symbol, at: Date.parse(candles[0].time) }]))
  const earliest = Math.min(...starts.map(({ at }) => at))
  return starts.filter(({ at }) => at - earliest > HOLIDAY_GAP_MS).map(({ symbol }) => symbol)
}

/** 0~100 좌표의 SVG 경로. 빈 날은 건너뛰어 앞뒤를 잇는다 / An SVG path in 0–100 space; gaps are bridged */
export function linePath(values: readonly (number | null)[], min: number, max: number): string {
  const span = max - min || 1
  const step = values.length > 1 ? 100 / (values.length - 1) : 0
  const points = values.flatMap((value, index) =>
    value === null ? [] : [`${round(index * step)},${round(100 - ((value - min) / span) * 100)}`],
  )
  return points.length === 0 ? '' : `M${points.join('L')}`
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** 읽기 쉬운 간격의 눈금 / Ticks at a round step */
export function axisTicks(min: number, max: number, count = 5): number[] {
  const span = max - min
  if (!(span > 0)) return [min]
  const rough = span / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((unit) => unit * power).find((size) => size >= rough) ?? 10 * power
  const ticks: number[] = []
  for (let index = Math.ceil(min / step); index * step <= max + step * 1e-9; index++) ticks.push(Number((index * step).toPrecision(12)))
  return ticks
}

/**
 * 선 끝 이름표가 서로 겹치지 않게 세로 위치(%)를 벌린다 — 순서는 유지하고 0~100 안에 둔다.
 * Spread the end labels' vertical positions (percent) so they never overlap, keeping their order and staying within 0–100.
 */
export function spreadLabels(positions: readonly number[], gap: number): number[] {
  const order = positions.map((_, index) => index).sort((a, b) => positions[a] - positions[b])
  const placed = [...positions]
  order.forEach((index, rank) => {
    if (rank > 0) placed[index] = Math.max(placed[index], placed[order[rank - 1]] + gap)
  })
  let limit = 100
  for (const index of [...order].reverse()) {
    placed[index] = Math.min(placed[index], limit)
    limit = placed[index] - gap
  }
  return placed
}
