import { describe, expect, it } from 'vitest'

import type { ChartData } from '../api/types.ts'
import tokens from '../styles/tokens.css?raw'
import { assignSlots, axisTicks, lateStarters, linePath, MAX_COMPARE, normalize, parseSymbols, spreadLabels, toSearch } from './compare.ts'

function chart(symbol: string, points: [string, number][]): ChartData {
  return {
    symbol, period: '3m', ma5: [], ma20: [], signals: [],
    candles: points.map(([time, close]) => ({ time, open: close, high: close, low: close, close, volume: 1 })),
  }
}

describe('parseSymbols', () => {
  it('중복과 빈 값을 버리고 별칭을 바로잡고 최대 개수에서 자른다 / dedupes, canonicalises and caps', () => {
    expect(parseSymbols('aapl,,AAPL, 005930.KS ')).toEqual(['AAPL', '005930.KS'])
    expect(MAX_COMPARE).toBe(5)
    expect(parseSymbols('A,B,C,D,E,F')).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(parseSymbols(null)).toEqual([])
  })

  it('주소로 되돌릴 수 있다 / round-trips through the address', () => {
    expect(parseSymbols(new URLSearchParams(toSearch(['AAPL', '005930.KS'])).get('s'))).toEqual(['AAPL', '005930.KS'])
  })
})

describe('normalize', () => {
  it('모두가 값을 가진 첫날을 0%로 맞춘다 / starts every line at 0% on the first shared day', () => {
    const result = normalize([
      chart('US', [['2026-01-01', 50], ['2026-01-02', 100], ['2026-01-05', 110]]),
      chart('KR', [['2026-01-02', 1000], ['2026-01-05', 900]]),
    ])
    expect(result.dates).toEqual(['2026-01-02', '2026-01-05'])
    expect(result.series.map((s) => s.values)).toEqual([[0, 10], [0, -10]].map((v) => v.map((n) => expect.closeTo(n))))
  })

  it('휴장일이 다르면 빈 날을 null로 두고 마지막 값을 따로 준다 / leaves a holiday null and reports the last value', () => {
    const result = normalize([
      chart('US', [['2026-01-02', 100], ['2026-01-05', 110], ['2026-01-06', 120]]),
      chart('KR', [['2026-01-02', 100], ['2026-01-06', 90]]),
    ])
    expect(result.series[1].values).toEqual([0, null, expect.closeTo(-10)])
    expect(result.series[1].last).toBeCloseTo(-10)
  })

  it('첫날이 한쪽의 휴장일이면 직전 종가를 기준으로 삼는다 / uses the latest earlier close when one market was shut that day', () => {
    const result = normalize([
      chart('US', [['2026-01-01', 100], ['2026-01-05', 110]]),
      chart('KR', [['2026-01-02', 100], ['2026-01-05', 120]]),
    ])
    expect(result.dates[0]).toBe('2026-01-02')
    expect(result.series[0].values).toEqual([0, expect.closeTo(10)])
  })

  it('가격이 없는 종목은 빼고 범위에는 항상 0을 넣는다 / drops empty charts and always includes 0 in the range', () => {
    const result = normalize([chart('A', [['2026-01-02', 100], ['2026-01-05', 130]]), chart('B', [])])
    expect(result.series.map((s) => s.symbol)).toEqual(['A'])
    expect(result.min).toBeLessThanOrEqual(0)
    expect(result.max).toBeGreaterThanOrEqual(30)
    expect(normalize([]).dates).toEqual([])
  })
})

describe('lateStarters', () => {
  it('뒤늦게 상장해 비교 시작일을 늦춘 종목을 찾는다 / finds the stock whose late listing moved the start', () => {
    const old = chart('OLD', [['2026-10-01', 1], ['2026-12-31', 2]])
    const fresh = chart('NEW', [['2026-11-19', 1], ['2026-12-31', 2]])
    expect(lateStarters([old, fresh])).toEqual(['NEW'])
    // 비교 대상이 없거나 똑같이 짧으면 줄어든 기간도 없다 / Alone, or all equally short, nothing was cut
    expect(lateStarters([fresh])).toEqual([])
    expect(lateStarters([fresh, chart('B', [])])).toEqual([])
  })

  it('연휴로 며칠 늦은 시장은 세지 않는다 / ignores a market that was only shut for a holiday', () => {
    expect(lateStarters([chart('US', [['2026-10-01', 1]]), chart('KR', [['2026-10-09', 1]])])).toEqual([])
  })
})

it('linePath는 빈 날을 건너뛰어 선을 잇는다 / linePath bridges the gaps', () => {
  expect(linePath([0, null, 10], 0, 10)).toBe('M0,100L100,0')
  expect(linePath([null, null], 0, 10)).toBe('')
})

describe('assignSlots', () => {
  it('자리마다 두 테마의 색이 있다 / every slot has a colour in both themes', () => {
    const defined = [...tokens.matchAll(/--series-(\d+):\s*#[0-9a-f]{6}/g)].map(([, slot]) => Number(slot))
    const slots = Array.from({ length: MAX_COMPARE }, (_, index) => index + 1)
    expect(defined).toEqual([...slots, ...slots])
  })

  it('하나를 빼도 나머지의 색 자리는 그대로고 새 종목이 빈자리를 쓴다 / removing one never repaints the rest', () => {
    const first = assignSlots([], ['A', 'B', 'C'])
    expect(first).toEqual(['A', 'B', 'C', null, null])
    const removed = assignSlots(first, ['B', 'C'])
    expect(removed).toEqual([null, 'B', 'C', null, null])
    expect(assignSlots(removed, ['B', 'C', 'D'])).toEqual(['D', 'B', 'C', null, null])
  })
})

describe('축과 이름표 / axis and labels', () => {
  it('눈금은 읽기 쉬운 간격이고 0을 지난다 / ticks are round and pass through zero', () => {
    expect(axisTicks(-12, 31)).toEqual([-10, 0, 10, 20, 30])
    expect(axisTicks(-0.9, 0.9)).toEqual([-0.5, 0, 0.5])
    expect(axisTicks(0, 0)).toEqual([0])
  })

  it('이름표는 겹치지 않고 순서와 범위를 유지한다 / labels keep their order, spacing and bounds', () => {
    expect(spreadLabels([50, 51, 10], 6)).toEqual([50, 56, 10])
    expect(spreadLabels([99, 100, 98], 6)).toEqual([94, 100, 88])
  })
})
