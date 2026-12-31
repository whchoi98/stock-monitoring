import { beforeEach, describe, expect, it } from 'vitest'

import type { Quote } from '../api/types.ts'
import { valuate } from './portfolio.ts'
import { PORTFOLIO_KEY, portfolioStore, removeHolding, saveHolding } from './portfolioStore.ts'

function quote(symbol: string, changes: Partial<Quote>): Quote {
  return {
    symbol, name: symbol, name_ko: null, price: 100, change: 0, change_pct: 0, volume: 1, market: 'us', currency: 'USD',
    sector: 'Technology', market_cap: null, ...changes,
  }
}

beforeEach(() => {
  localStorage.clear()
  portfolioStore.reload()
})

describe('portfolioStore', () => {
  it('같은 종목은 덮어쓰고 순서를 유지한다 / replaces a holding in place', () => {
    saveHolding({ symbol: 'AAPL', quantity: 1, avgPrice: 100 })
    saveHolding({ symbol: 'MSFT', quantity: 2, avgPrice: 200 })
    saveHolding({ symbol: 'AAPL', quantity: 5, avgPrice: 120 })
    expect(portfolioStore.get()).toEqual([
      { symbol: 'AAPL', quantity: 5, avgPrice: 120 }, { symbol: 'MSFT', quantity: 2, avgPrice: 200 },
    ])
    removeHolding('AAPL')
    expect(portfolioStore.get().map((h) => h.symbol)).toEqual(['MSFT'])
  })

  it('손상된 항목은 읽지 않는다 / ignores corrupt entries', () => {
    localStorage.setItem(PORTFOLIO_KEY, JSON.stringify([
      { symbol: 'AAPL', quantity: 1, avgPrice: 100 }, { symbol: 'BAD', quantity: -1, avgPrice: 1 },
      { symbol: 'NAN', quantity: 'x', avgPrice: 1 }, null, { symbol: 'AAPL', quantity: 9, avgPrice: 9 },
    ]))
    portfolioStore.reload()
    expect(portfolioStore.get()).toEqual([{ symbol: 'AAPL', quantity: 1, avgPrice: 100 }])
  })
})

describe('valuate', () => {
  const holdings = [
    { symbol: 'AAPL', quantity: 10, avgPrice: 80 },
    { symbol: '005930.KS', quantity: 100, avgPrice: 2000 },
  ]
  const quotes = [
    quote('AAPL', { price: 100, change: 2 }),
    quote('005930.KS', { price: 1000, change: -10, market: 'kr', currency: 'KRW', sector: 'Semiconductor' }),
  ]

  it('원화로 합쳐 손익, 오늘 변동, 비중을 계산한다 / totals in won with profit, today and weight', () => {
    const result = valuate(holdings, quotes, 1000)
    expect(result.total).toEqual({ value: 1_100_000, cost: 1_000_000, profit: 100_000, profitPct: 10, today: 19_000 })
    expect(result.rows[0]).toMatchObject({ value: 1000, cost: 800, profit: 200, profitPct: 25, today: 20, valueKrw: 1_000_000 })
    expect(result.rows[0].weight).toBeCloseTo(90.909, 2)
    expect(result.sectors.map((s) => [s.sector, Math.round(s.weight)])).toEqual([['Technology', 91], ['Semiconductor', 9]])
  })

  it('환율이 없으면 달러 종목이 있을 때 합계를 내지 않는다 / no total for a mixed book without a rate', () => {
    const result = valuate(holdings, quotes, null)
    expect(result.total).toBeNull()
    expect(result.rows[0].profit).toBe(200)
    expect(result.rows[0].weight).toBeNull()
    expect(valuate([holdings[1]], quotes, null).total?.value).toBe(100_000)
  })

  it('시세가 없는 종목이 있으면 합계에서 빠졌음을 알린다 / reports holdings without a quote', () => {
    const result = valuate([...holdings, { symbol: 'GONE', quantity: 1, avgPrice: 1 }], quotes, 1000)
    expect(result.missing).toEqual(['GONE'])
    expect(result.rows).toHaveLength(3)
    expect(result.rows[2].value).toBeNull()
    expect(result.total?.value).toBe(1_100_000)
  })
})
