/**
 * 2026-09-13 공개 API 및 100+100종목 시세 스냅샷을 사용한다. 파생 종목·기간 응답과 AI는 모의 응답이다.
 * Public API and 100+100 quote snapshots from 2026-09-13, with synthetic detail/period variants and AI output.
 * No upstream service is contacted.
 */
import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import type { ChartData, Envelope, InvestorsData, NewsItem, OrderBookData, Overview, Quote, StockDetail } from '../src/api/types.ts'

interface Snapshots {
  overview: Envelope<Overview>
  us: Envelope<Quote[]>
  kr: Envelope<Quote[]>
  stock: Envelope<StockDetail>
  chart: Envelope<ChartData>
  news: Envelope<NewsItem[]>
  stockNews: Envelope<NewsItem[]>
  orderbook: Envelope<OrderBookData>
  investors: Envelope<InvestorsData>
}

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/market.json', import.meta.url), 'utf8')) as Snapshots
/** 개요 응답의 시각 / When the overview snapshot was taken */
export const OVERVIEW_AT = Date.parse(fixtures.overview.asOf)

export interface ApiState {
  failedMarkets: Set<string>
  /** 모든 API 연결을 끊는다 / Drops every API connection */
  unreachable: boolean
  /** 서버가 길게 캐시하는 종목 응답이 개요보다 오래된 정도 / How much older the long-cached stock responses are than the overview */
  stockAgeMs?: number
  aiRequests: number
  waitForMarket?: (market: string) => Promise<void>
}

export async function mockApi(page: Page): Promise<ApiState> {
  const state: ApiState = { failedMarkets: new Set(), unreachable: false, aiRequests: 0 }
  const latestQuote = Math.max(Date.parse(fixtures.us.asOf), Date.parse(fixtures.kr.asOf))
  await page.clock.setFixedTime(new Date(latestQuote + 60_000))
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    if (state.unreachable) return route.abort('connectionfailed')
    const request = route.request()
    const url = new URL(request.url())
    const parts = url.pathname.split('/')
    const symbol = decodeURIComponent(parts[3] ?? '')
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

    if (url.pathname.startsWith('/api/ai/') && request.method() === 'POST') {
      state.aiRequests++
      const raw = request.postData()
      const input = raw === null ? {} : JSON.parse(raw) as Record<string, string>
      const analysis = '## 테스트 분석 결과\n\n이 내용은 브라우저 동작 검증용 응답입니다.\n\n| 구분 | 상태 |\n| --- | --- |\n| 스트리밍 | 정상 |'
      const data = url.pathname.includes('/stocks/')
        ? { symbol: parts[4], analysis, ...(input.question ? { question: input.question } : {}) }
        : { ...input, analysis }
      const frames = [
        ['phase', { phase: 'analyzing' }],
        ['delta', { text: analysis }],
        ['final', { asOf: fixtures.overview.asOf, marketOpen: false, data }],
      ].map(([event, body]) => `event: ${event}\ndata: ${JSON.stringify(body)}\n\n`).join('')
      await route.fulfill({ status: 200, contentType: 'text/event-stream', body: frames })
      return
    }

    if (url.pathname === '/api/market/quotes') {
      const market = url.searchParams.get('market') === 'kr' ? 'kr' : 'us'
      await state.waitForMarket?.(market)
      if (state.failedMarkets.has(market)) return json({ detail: 'quotes_unavailable' }, 503)
      return json(fixtures[market])
    }
    if (url.pathname === '/api/market/overview') return json(fixtures.overview)
    if (url.pathname === '/api/market/news') return json(fixtures.news)
    if (url.pathname.startsWith('/api/stocks/')) {
      const suffix = parts[4]
      const aged = state.stockAgeMs === undefined ? undefined : new Date(OVERVIEW_AT - state.stockAgeMs).toISOString()
      const at = aged === undefined ? {} : { asOf: aged }
      if (suffix === 'chart') return json({ ...fixtures.chart, ...at, data: { ...fixtures.chart.data, symbol, period: url.searchParams.get('period') } })
      if (suffix === 'news') return json({ ...fixtures.stockNews, ...at })
      if (suffix === 'orderbook') return json(fixtures.orderbook)
      if (suffix === 'investors') return json({ ...fixtures.investors, ...at })
      const quote = [...fixtures.us.data, ...fixtures.kr.data].find(row => row.symbol === symbol)
      if (quote === undefined) return json({ detail: 'not_found' }, 404)
      return json({
        ...fixtures.stock,
        data: {
          ...fixtures.stock.data, ...quote,
          day_change: quote.change, day_change_pct: quote.change_pct,
          prev_close: quote.price - quote.change,
          ...(aged === undefined ? {} : { last_updated: aged }),
        },
      })
    }
    return json({ detail: 'unexpected_test_route' }, 404)
  })
  return state
}
