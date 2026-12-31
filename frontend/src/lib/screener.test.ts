import { describe, expect, it } from 'vitest'

import type { Quote, StockMetrics } from '../api/types.ts'
import { buildRows, filterRows, presetCounts, PRESETS, presetFor, presetsFor, sortRows } from './screener.ts'

function quote(symbol: string, changes: Partial<Quote> = {}): Quote {
  return {
    symbol, name: symbol, name_ko: null, price: 100, change: 1, change_pct: 1, volume: 1000,
    market: 'us', currency: 'USD', sector: 'Technology', market_cap: 1e12, ...changes,
  }
}

function metrics(symbol: string, changes: Partial<StockMetrics> = {}): StockMetrics {
  return {
    symbol, week52_high: 200, week52_low: 50, ma50: 90, ma200: 80, avg_volume: 1000, pe_ratio: 20, forward_pe: 18,
    pbr: 3, dividend_yield: 1, analyst_rating: 2.2, earnings_at: null, earnings_estimated: false, ...changes,
  }
}

describe('buildRows', () => {
  it('실시간 가격으로 52주 위치와 거래량 배율을 계산한다 / derives values from the live price', () => {
    const [row] = buildRows([quote('A', { price: 125, volume: 2500 })], [metrics('A')])
    expect(row.fromHigh).toBeCloseTo(-37.5)
    expect(row.fromLow).toBeCloseTo(150)
    expect(row.position).toBeCloseTo(0.5)
    expect(row.volumeRatio).toBeCloseTo(2.5)
  })

  it('지표가 없으면 값을 지어내지 않는다 / never invents a value for a missing metric', () => {
    const [row] = buildRows([quote('A')], [])
    expect([row.fromHigh, row.fromLow, row.position, row.volumeRatio, row.metrics]).toEqual([null, null, null, null, null])
    const [partial] = buildRows([quote('B')], [metrics('B', { week52_low: null, avg_volume: null })])
    expect([partial.fromLow, partial.position, partial.volumeRatio]).toEqual([null, null, null])
    expect(partial.fromHigh).toBeCloseTo(-50)
  })

  it('장중 신고가는 범위 끝에 머문다 / an intraday record high stays at the end of the range', () => {
    const [row] = buildRows([quote('A', { price: 210 })], [metrics('A')])
    expect(row.position).toBe(1)
    expect(row.fromHigh).toBe(0)
  })
})

describe('조건 / presets', () => {
  const rows = buildRows(
    [
      quote('UP', { change_pct: 5 }), quote('DOWN', { change_pct: -4 }), quote('BUSY', { volume: 3000 }),
      quote('HIGH', { price: 199 }), quote('LOW', { price: 51 }), quote('YIELD'), quote('CHEAP'), quote('LOSS'), quote('BARE'),
    ],
    [
      metrics('UP'), metrics('DOWN'), metrics('BUSY'), metrics('HIGH'), metrics('LOW'),
      metrics('YIELD', { dividend_yield: 4.2 }), metrics('CHEAP', { pe_ratio: 9 }), metrics('LOSS', { pe_ratio: -5 }),
    ],
  )
  const matched = (key: string) => rows.filter(presetFor(key, 'us').match).map((row) => row.quote.symbol)

  it.each([
    ['gainers', ['UP']], ['losers', ['DOWN']], ['volume', ['BUSY']], ['high', ['HIGH']], ['low', ['LOW']],
    ['dividend', ['YIELD']], ['value', ['CHEAP']],
  ])('%s 조건은 해당 종목만 고른다 / picks only its stocks', (key, expected) => {
    expect(matched(key)).toEqual(expected)
  })

  it('상승 추세는 현재가 > 50일선 > 200일선이다 / an uptrend is price > 50-day > 200-day', () => {
    expect(matched('uptrend')).toEqual(['UP', 'DOWN', 'BUSY', 'HIGH', 'YIELD', 'CHEAP', 'LOSS'])
  })

  it('한국 시장에는 PER 조건이 없고, 없는 조건 주소는 전체로 돌아간다 / KR has no PE preset; unknown keys fall back to all', () => {
    expect(presetsFor('kr').some((preset) => preset.key === 'value')).toBe(false)
    expect(presetFor('value', 'kr').key).toBe('all')
    expect(presetFor('nope', 'us').key).toBe('all')
    expect(presetFor(null, 'us').key).toBe('all')
  })

  it('조건마다 종목 수를 센다 / counts the matches of every preset', () => {
    const counts = presetCounts(rows, 'us')
    expect(counts.get('all')).toBe(rows.length)
    expect(counts.get('dividend')).toBe(1)
    expect(counts.size).toBe(PRESETS.length)
  })
})

describe('sortRows / filterRows', () => {
  const rows = buildRows(
    [quote('A', { name_ko: '가나다' }), quote('B', { sector: 'Energy' }), quote('C')],
    [metrics('A', { dividend_yield: 1 }), metrics('C', { dividend_yield: 3 })],
  )

  it('결측은 방향과 무관하게 맨 뒤다 / gaps stay last in either direction', () => {
    expect(sortRows(rows, { key: 'dividend', direction: 'desc' }).map((r) => r.quote.symbol)).toEqual(['C', 'A', 'B'])
    expect(sortRows(rows, { key: 'dividend', direction: 'asc' }).map((r) => r.quote.symbol)).toEqual(['A', 'C', 'B'])
  })

  it('이름, 초성, 업종으로 거른다 / filters by name, Hangul initials and sector', () => {
    expect(filterRows(rows, { query: 'ㄱㄴㄷ', sector: '' }).map((r) => r.quote.symbol)).toEqual(['A'])
    expect(filterRows(rows, { query: '', sector: 'Energy' }).map((r) => r.quote.symbol)).toEqual(['B'])
  })
})
