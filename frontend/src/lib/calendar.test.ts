import { describe, expect, it } from 'vitest'

import type { EconomicEvent, Quote, StockMetrics } from '../api/types.ts'
import { agenda, earningsOf, formatReading, kstDay, recentResults, relativeDay } from './calendar.ts'

const NOW = Date.parse('2026-12-31T05:00:00Z') // KST 14:00

function event(changes: Partial<EconomicEvent>): EconomicEvent {
  return {
    name: 'Unemployment Rate', name_ko: '실업률', country: 'US', at: '2027-01-08T13:30:00+00:00', period: 'Dec', unit: '%',
    actual: null, expected: null, previous: 4, major: true, unconfirmed: false, ...changes,
  }
}
const QUOTES = [
  { symbol: 'AAPL', name: 'Apple', name_ko: '애플', market: 'us', market_cap: 5e12 },
  { symbol: 'JPM', name: 'JPMorgan', name_ko: null, market: 'us', market_cap: 9e11 },
] as Quote[]
const METRICS = [
  { symbol: 'AAPL', earnings_at: '2027-01-28T21:00:00+00:00', earnings_estimated: false },
  { symbol: 'JPM', earnings_at: '2026-12-01T12:00:00+00:00', earnings_estimated: true },
  { symbol: 'NONE', earnings_at: null, earnings_estimated: false },
] as StockMetrics[]

it('미국 장 마감 뒤 발표는 한국 날짜로 다음 날이다 / a US after-close release falls on the next day in Seoul', () => {
  expect(kstDay('2027-01-28T21:00:00+00:00')).toBe('2027-01-29')
  expect(kstDay('bad')).toBeNull()
})

it('지난 실적과 모르는 종목은 뺀다 / drops past earnings and unknown stocks', () => {
  expect(earningsOf(QUOTES, METRICS, NOW).map((item) => [item.symbol, item.day])).toEqual([['AAPL', '2027-01-29']])
})

describe('agenda', () => {
  const earnings = earningsOf(QUOTES, METRICS, NOW)

  it('날짜별로 묶고 시간순으로 놓는다 / groups by day in order', () => {
    const days = agenda([
      event({ name: 'B', at: '2027-01-08T15:00:00+00:00' }), event({ name: 'A', at: '2027-01-08T13:30:00+00:00' }),
      event({ name: 'K', country: 'KR', at: '2027-01-07T23:00:00+00:00' }),
    ], earnings, NOW, 60)
    // KST로는 세 발표가 모두 1월 8일이거나 9일이다 / In KST they land on the 8th and the 9th
    expect(days.map((day) => [day.day, day.events.map((e) => e.name), day.earnings.map((e) => e.symbol)])).toEqual([
      ['2027-01-08', ['K', 'A'], []], ['2027-01-09', ['B'], []], ['2027-01-29', [], ['AAPL']],
    ])
  })

  it('기간 밖과 이미 지난 발표는 보이지 않는다 / hides what is past or beyond the window', () => {
    expect(agenda([event({ at: '2026-12-30T00:00:00+00:00' }), event({})], earnings, NOW, 7)).toEqual([])
  })

  it('오늘 이미 발표된 지표는 결과로 보낸다 / a release already published today moves to the results', () => {
    const published = event({ at: '2026-12-31T01:00:00+00:00', actual: 2.9 })
    expect(agenda([published], [], NOW, 7)).toEqual([])
    expect(recentResults([published, event({})])).toEqual([published])
  })
})

it('결과는 최근 것부터다 / results run newest first', () => {
  const results = recentResults([
    event({ name: 'old', at: '2026-12-28T00:00:00+00:00', actual: 1 }), event({ name: 'new', at: '2026-12-30T00:00:00+00:00', actual: 2 }),
  ])
  expect(results.map((e) => e.name)).toEqual(['new', 'old'])
})

it('천 명이나 십억 달러 같은 단위는 읽는 수로 풀어 쓴다 / spells scaled units out as plain numbers', () => {
  expect(formatReading(181, '천 명')).toBe('181,000명')
  expect(formatReading(-6, '천 명')).toBe('-6,000명')
  expect(formatReading(3.49, '백만 채')).toBe('349만채')
  expect(formatReading(48.65, '십억 달러')).toBe('486.5억달러')
  expect(formatReading(-0.3, '%')).toBe('-0.3%')
  expect(formatReading(55.4, '')).toBe('55.4')
  expect(formatReading(null, '%')).toBe('—')
})

it('남은 날을 말로 쓴다 / says how far away a day is', () => {
  expect(relativeDay('2026-12-31', NOW)).toBe('오늘')
  expect(relativeDay('2027-01-01', NOW)).toBe('내일')
  expect(relativeDay('2027-01-08', NOW)).toBe('8일 뒤')
})
