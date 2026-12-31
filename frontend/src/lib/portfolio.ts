/**
 * 보유 종목 평가 — 종목별 손익은 그 종목의 통화로, 합계와 비중은 원화로 계산한다.
 * Valuing the holdings: each row in its own currency, totals and weights in won.
 *
 * 매수 당시 환율을 모르므로 원금도 현재 환율로 바꾼다. 따라서 환차손익은 합계에 들어가지 않는다.
 * The rate at purchase is unknown, so the cost converts at today's rate and currency gains stay out of the totals.
 */
import type { Quote } from '../api/types.ts'
import { formatPrice, type Currency } from './format.ts'
import type { Holding } from './portfolioStore.ts'

export interface Totals {
  value: number
  cost: number
  profit: number
  profitPct: number
  /** 오늘의 평가액 변동 / Today's change in value */
  today: number
}

export interface PortfolioRow extends Holding {
  quote: Quote | null
  value: number | null
  cost: number
  profit: number | null
  profitPct: number | null
  today: number | null
  valueKrw: number | null
  /** 원화 평가액 기준 비중(%) / Weight by value in won, percent */
  weight: number | null
}

export interface Valuation {
  rows: PortfolioRow[]
  /** 원화 합계. 달러 종목이 있는데 환율을 모르면 null / The total in won; null when a USD holding has no rate */
  total: Totals | null
  /** 통화별 합계 — 원화 합계를 낼 수 없을 때 보인다 / Per-currency totals, for when no won total exists */
  byCurrency: Partial<Record<Currency, Totals>>
  sectors: { sector: string; value: number; weight: number }[]
  /** 시세가 없어 합계에서 빠진 종목 / Holdings left out of the totals for want of a quote */
  missing: string[]
}

/** 통화 기호를 붙인 금액 / An amount with its currency sign */
export function money(value: number, currency: Currency): string {
  const amount = formatPrice(Math.abs(value), currency)
  const sign = value < 0 ? '-' : ''
  return currency === 'KRW' ? `${sign}${amount}원` : `${sign}$${amount}`
}

export function signedMoney(value: number, currency: Currency): string {
  return value > 0 ? `+${money(value, currency)}` : money(value, currency)
}

function sum(rows: readonly PortfolioRow[], rateOf: (row: PortfolioRow) => number): Totals {
  let value = 0
  let cost = 0
  let today = 0
  for (const row of rows) {
    const rate = rateOf(row)
    value += (row.value ?? 0) * rate
    cost += row.cost * rate
    today += (row.today ?? 0) * rate
  }
  return { value, cost, profit: value - cost, profitPct: cost > 0 ? ((value - cost) / cost) * 100 : 0, today }
}

export function valuate(holdings: readonly Holding[], quotes: readonly Quote[], usdKrw: number | null): Valuation {
  const bySymbol = new Map(quotes.map((quote) => [quote.symbol, quote]))
  const rateOf = (currency: Currency) => (currency === 'KRW' ? 1 : usdKrw)

  const rows: PortfolioRow[] = holdings.map((holding) => {
    const quote = bySymbol.get(holding.symbol) ?? null
    const cost = holding.quantity * holding.avgPrice
    if (quote === null) {
      return { ...holding, quote, value: null, cost, profit: null, profitPct: null, today: null, valueKrw: null, weight: null }
    }
    const value = holding.quantity * quote.price
    const rate = rateOf(quote.currency)
    return {
      ...holding, quote, value, cost, profit: value - cost, profitPct: ((value - cost) / cost) * 100,
      today: holding.quantity * quote.change, valueKrw: rate === null ? null : value * rate, weight: null,
    }
  })

  const priced = rows.filter((row) => row.quote !== null)
  const convertible = priced.length > 0 && priced.every((row) => row.valueKrw !== null)
  const total = convertible ? sum(priced, (row) => rateOf(row.quote!.currency) ?? 0) : null
  const byCurrency: Valuation['byCurrency'] = {}
  for (const currency of ['KRW', 'USD'] as const) {
    const group = priced.filter((row) => row.quote!.currency === currency)
    if (group.length > 0) byCurrency[currency] = sum(group, () => 1)
  }

  const bySector = new Map<string, number>()
  if (total !== null) {
    for (const row of priced) {
      row.weight = ((row.valueKrw ?? 0) / total.value) * 100
      bySector.set(row.quote!.sector, (bySector.get(row.quote!.sector) ?? 0) + (row.valueKrw ?? 0))
    }
  }
  return {
    rows,
    total,
    byCurrency,
    sectors: [...bySector].map(([sector, value]) => ({ sector, value, weight: (value / total!.value) * 100 })).sort((a, b) => b.value - a.value),
    missing: rows.filter((row) => row.quote === null).map((row) => row.symbol),
  }
}
