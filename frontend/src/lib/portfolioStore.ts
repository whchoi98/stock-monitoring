/**
 * 보유 종목 — 수량과 평균 단가를 브라우저(localStorage)에만 저장한다. 어떤 API에도 보내지 않는다.
 * Holdings: quantity and average price, stored in the browser (localStorage) only and sent to no API.
 */
import { createLocalStore, useLocalStore } from './localStore.ts'
import { canonicalSymbol } from './symbols.ts'

export const PORTFOLIO_KEY = 'stock-monitoring:portfolio'

export interface Holding {
  symbol: string
  quantity: number
  /** 종목 통화의 평균 매수 단가 / Average purchase price in the stock's currency */
  avgPrice: number
}

const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0

function parseHoldings(raw: unknown): Holding[] | null {
  if (!Array.isArray(raw)) return null
  const seen = new Map<string, Holding>()
  for (const item of raw as unknown[]) {
    if (item === null || typeof item !== 'object') continue
    const { symbol, quantity, avgPrice } = item as Record<string, unknown>
    if (typeof symbol !== 'string' || symbol === '' || !positive(quantity) || !positive(avgPrice)) continue
    const canonical = canonicalSymbol(symbol)
    if (!seen.has(canonical)) seen.set(canonical, { symbol: canonical, quantity, avgPrice })
  }
  return [...seen.values()]
}

export const portfolioStore = createLocalStore<Holding[]>(PORTFOLIO_KEY, [], parseHoldings)

/** 종목당 한 줄 — 이미 있으면 그 자리에서 바꾼다 / One row per stock; an existing one is replaced in place */
export function saveHolding(holding: Holding): void {
  const next = { ...holding, symbol: canonicalSymbol(holding.symbol) }
  const current = portfolioStore.get()
  portfolioStore.set(
    current.some((item) => item.symbol === next.symbol)
      ? current.map((item) => (item.symbol === next.symbol ? next : item))
      : [...current, next],
  )
}

export function removeHolding(symbol: string): void {
  portfolioStore.set(portfolioStore.get().filter((item) => item.symbol !== symbol))
}

export function useHoldings(): Holding[] {
  return useLocalStore(portfolioStore)
}
