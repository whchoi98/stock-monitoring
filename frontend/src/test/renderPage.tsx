/**
 * 화면 테스트 도우미 — 실제 쿼리 훅을 쓰고 `fetch`만 경로별 응답으로 바꾼다.
 * Page test helpers: the real query hooks run, and only `fetch` is replaced with per-path responses.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'

import type { Quote, StockMetrics } from '../api/types.ts'
import { Address } from './Address.tsx'

export function quote(symbol: string, changes: Partial<Quote> = {}): Quote {
  return {
    symbol, name: symbol, name_ko: null, price: 100, change: 1, change_pct: 1, volume: 1000,
    market: 'us', currency: 'USD', sector: 'Technology', market_cap: 1e12, ...changes,
  }
}

export function metrics(symbol: string, changes: Partial<StockMetrics> = {}): StockMetrics {
  return {
    symbol, week52_high: 200, week52_low: 50, ma50: 90, ma200: 80, avg_volume: 1000, pe_ratio: 20, forward_pe: 18,
    pbr: 3, dividend_yield: 1, analyst_rating: 2.2, earnings_at: null, earnings_estimated: false, ...changes,
  }
}

/** 키는 경로와 쿼리의 앞부분. 숫자 값은 그 상태 코드의 실패다 / Keys are path prefixes; a number answers with that status */
export type Responses = Record<string, unknown>

export function stubApi(responses: Responses): ReturnType<typeof vi.fn<typeof fetch>> {
  const keys = Object.keys(responses).sort((a, b) => b.length - a.length)
  const mock = vi.fn<typeof fetch>((input) => {
    const url = String(input)
    const key = keys.find((item) => url.startsWith(item))
    const value = key === undefined ? 404 : responses[key]
    if (typeof value === 'number') return Promise.resolve(new Response(JSON.stringify({ detail: 'failed' }), { status: value }))
    const body = { asOf: new Date().toISOString(), marketOpen: true, data: value }
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

export function renderPage(element: ReactElement, path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchInterval: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        {element}
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
