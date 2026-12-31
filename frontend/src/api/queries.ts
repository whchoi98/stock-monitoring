/**
 * TanStack Query 훅 — envelope을 언래핑해 화면이 쓰는 평평한 형태로 돌려준다.
 * TanStack Query hooks; they unwrap the envelope into the flat shape the UI consumes.
 *
 * 모든 훅은 `{data, asOf, marketOpen, isLoading, isFetching, error}`를 돌려준다.
 * 폴링은 여기 정의된 두 상수만 쓴다 — 수동 setInterval 금지.
 * Every hook returns `{data, asOf, marketOpen, isLoading, isFetching, error}`, and polling uses only the two constants
 * defined here; never a hand-rolled setInterval.
 */
import { useQueries, useQuery, type QueryFunctionContext, type UseQueryResult } from '@tanstack/react-query'
import { useMemo } from 'react'

import { apiGet } from './client.ts'
import type {
  ChartData,
  ChartPeriod,
  EconomicEvent,
  Envelope,
  GlobalAsset,
  InvestorsData,
  Market,
  NewsItem,
  OrderBookData,
  Overview,
  Quote,
  StockDetail,
  StockMetrics,
} from './types.ts'

/** 시세류 폴링 주기 / Polling interval for price-like data */
export const QUOTE_POLL_MS = 45_000

/** 뉴스 폴링 주기 / Polling interval for news */
export const NEWS_POLL_MS = 120_000

/**
 * 모든 쿼리 훅의 반환 형태 / The shape every query hook returns.
 *
 * 첫 응답이 없으면 데이터·시각·장 상태는 undefined다. 갱신 실패는 기존 스냅샷과 오류를 함께 돌려준다.
 * Until the first response, data, timestamp and market state are undefined. A failed refresh returns
 * the existing snapshot alongside the error; "unknown" is never faked to "closed".
 */
export interface QueryResult<T> {
  data: T | undefined
  asOf: string | undefined
  marketOpen: boolean | undefined
  isLoading: boolean
  /** 초기 요청 또는 갱신 중 — 기존 fixture와 호환되는 선택 필드 / Initial fetch or refresh; optional for existing fixtures */
  isFetching?: boolean
  error: Error | null
}

/**
 * 첫 응답을 기다리는 중인지 — 오프라인으로 멈춘(paused) 조회도 포함한다. react-query의 `isLoading`은 이때 false라서
 * 화면이 "데이터가 없습니다"라고 잘못 말하게 된다.
 * Whether the first response is still awaited, including a query paused offline. react-query's own `isLoading` is false
 * there, which made panels claim there was no data.
 */
function isAwaiting(query: { isPending: boolean; fetchStatus: 'fetching' | 'paused' | 'idle' }): boolean {
  return query.isPending && query.fetchStatus !== 'idle'
}

/** envelope을 평평하게 펼친다 / Flatten the envelope */
function unwrap<T>(
  envelope: Envelope<T> | undefined,
  isLoading: boolean,
  error: Error | null,
  isFetching: boolean,
): QueryResult<T> {
  return {
    data: envelope?.data,
    asOf: envelope?.asOf,
    marketOpen: envelope?.marketOpen,
    isLoading,
    isFetching,
    error,
  }
}

/** GET + 폴링 + 언래핑 공통 처리 / Shared GET, polling and unwrapping */
function useEnvelopeQuery<T>(
  queryKey: readonly unknown[],
  path: string,
  refetchInterval: number,
): QueryResult<T> {
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => apiGet<T>(path, signal),
    refetchInterval,
  })
  return unwrap(query.data, isAwaiting(query), query.error, query.isFetching)
}

// ---------------------------------------------------------------------------
// 시장 / Market
// ---------------------------------------------------------------------------

/** 지수 + 경제지표 + 시장요약 + 섹터 / Indices, indicators, summaries and sectors */
export function useOverview(): QueryResult<Overview> {
  return useEnvelopeQuery(['overview'], '/api/market/overview', QUOTE_POLL_MS)
}

/**
 * 시세 쿼리의 키와 fetch — `useQuotes`와 `useSymbolUniverse`가 공유한다. 키가 같아야 시세 표·워치리스트·
 * 검색이 한 캐시를 읽고, 요청도 한 번만 나간다.
 * The quotes query's key and fetch, shared by `useQuotes` and `useSymbolUniverse`: one key means the table, the
 * watchlist and the search read one cache and one request goes out.
 */
function quotesQuery(market: Market) {
  return {
    queryKey: ['quotes', market] as const,
    queryFn: ({ signal }: QueryFunctionContext) => apiGet<Quote[]>(`/api/market/quotes?market=${market}`, signal),
  }
}

/** 한 시장의 시세 테이블 / One market's quote table */
export function useQuotes(market: Market, options: { enabled?: boolean } = {}): QueryResult<Quote[]> {
  const query = useQuery({ ...quotesQuery(market), enabled: options.enabled, refetchInterval: QUOTE_POLL_MS })
  return unwrap(query.data, isAwaiting(query), query.error, query.isFetching)
}

/** 검색용 종목 유니버스 (US + KR) / The symbol universe for search (US plus KR) */
export interface SymbolUniverse {
  quotes: Quote[]
  isLoading: boolean
  /** 어느 시장이든 요청 중 / Either market is fetching */
  isFetching?: boolean
  /** 두 시장 중 먼저 실패한 쪽의 오류 / The first market's error, if either failed */
  error: Error | null
}

/**
 * 종목 검색이 쓰는 두 시장의 시세 — `enabled`가 false인 동안에는 요청을 내지 않는다.
 * The two markets' quotes for symbol search; while `enabled` is false no request goes out.
 *
 * 폴링 주기를 주지 않는다 — 검색은 신선한 가격이 필요 없다. 같은 키를 관찰하는 시세 표·워치리스트가 있으면
 * 그쪽의 45초 폴링이 캐시를 갱신하고, 이 훅은 그 값을 그냥 읽는다. 진행 중인 같은 키의 요청은 공유된다.
 * No polling interval here: search needs no fresh prices. When a table or watchlist observes the same key, its 45s
 * poll refreshes the cache and this hook simply reads it. In-flight requests for the same key are shared.
 */
export function useSymbolUniverse(enabled: boolean): SymbolUniverse {
  const us = useQuery({ ...quotesQuery('us'), enabled })
  const kr = useQuery({ ...quotesQuery('kr'), enabled })
  const usData = us.data?.data
  const krData = kr.data?.data
  const quotes = useMemo(() => [...(usData ?? []), ...(krData ?? [])], [usData, krData])
  return {
    quotes,
    isLoading: quotes.length === 0 && (isAwaiting(us) || isAwaiting(kr)),
    isFetching: us.isFetching || kr.isFetching,
    error: us.error ?? kr.error,
  }
}

/** 전체 뉴스 피드 / The whole news feed */
export function useNews(): QueryResult<NewsItem[]> {
  return useEnvelopeQuery(['news'], '/api/market/news', NEWS_POLL_MS)
}

/** 한 시장의 종목 지표 (종목 찾기, 비교, 캘린더) / One market's stock metrics, for the screener, comparison and calendar */
export function useMetrics(market: Market, options: { enabled?: boolean } = {}): QueryResult<StockMetrics[]> {
  const query = useQuery({
    queryKey: ['metrics', market],
    queryFn: ({ signal }) => apiGet<StockMetrics[]>(`/api/market/metrics?market=${market}`, signal),
    enabled: options.enabled,
    refetchInterval: NEWS_POLL_MS,
  })
  return unwrap(query.data, isAwaiting(query), query.error, query.isFetching)
}

/** 세계 지수, 환율, 금리, 원자재, 가상자산, ETF / World indices, currencies, yields, commodities, crypto and ETFs */
export function useGlobalMarkets(): QueryResult<GlobalAsset[]> {
  return useEnvelopeQuery(['global'], '/api/market/global', NEWS_POLL_MS)
}

/** 미국, 한국 경제지표 일정 / US and Korean economic releases */
export function useEconomicCalendar(): QueryResult<EconomicEvent[]> {
  return useEnvelopeQuery(['economic-calendar'], '/api/market/calendar', NEWS_POLL_MS)
}

// ---------------------------------------------------------------------------
// 종목 / Stocks
// ---------------------------------------------------------------------------

const stockKey = (symbol: string) => ['stock', symbol] as const
const stockUrl = (symbol: string) => `/api/stocks/${path(symbol)}`
const chartKey = (symbol: string, period: ChartPeriod) => ['chart', symbol, period] as const
const chartUrl = (symbol: string, period: ChartPeriod) => `/api/stocks/${path(symbol)}/chart?period=${period}`

/** 종목 상세 / A stock's detail */
export function useStock(symbol: string): QueryResult<StockDetail> {
  return useEnvelopeQuery(stockKey(symbol), stockUrl(symbol), QUOTE_POLL_MS)
}

/** 종목 차트 (OHLCV + MA + 크로스) / A stock's chart (OHLCV, MAs and crosses) */
export function useChart(symbol: string, period: ChartPeriod): QueryResult<ChartData> {
  return useEnvelopeQuery(chartKey(symbol, period), chartUrl(symbol, period), QUOTE_POLL_MS)
}

/** 여러 종목을 한 번에 조회한 결과 — 순서는 요청한 심볼 순서다 / Several stocks at once, in the order requested */
export interface ManyResult<T> {
  items: { data: T | undefined; isLoading: boolean; error: Error | null }[]
  /** 하나라도 첫 응답을 기다리는 중 / Any first response is still awaited */
  isLoading: boolean
}

function combineMany<T>(results: UseQueryResult<Envelope<T>>[]): ManyResult<T> {
  const items = results.map((query) => ({ data: query.data?.data, isLoading: isAwaiting(query), error: query.error }))
  return { items, isLoading: items.some((item) => item.isLoading) }
}

/** 비교 화면의 종목 상세 — 종목 화면과 같은 키를 쓴다 / Details for the comparison, on the stock screen's own keys */
export function useStocks(symbols: readonly string[]): ManyResult<StockDetail> {
  return useQueries({
    queries: symbols.map((symbol) => ({
      queryKey: stockKey(symbol),
      queryFn: ({ signal }: QueryFunctionContext) => apiGet<StockDetail>(stockUrl(symbol), signal),
      refetchInterval: QUOTE_POLL_MS,
    })),
    combine: combineMany<StockDetail>,
  })
}

/** 비교 화면의 차트 — 종목 화면과 같은 키를 쓴다 / Charts for the comparison, on the stock screen's own keys */
export function useCharts(symbols: readonly string[], period: ChartPeriod): ManyResult<ChartData> {
  return useQueries({
    queries: symbols.map((symbol) => ({
      queryKey: chartKey(symbol, period),
      queryFn: ({ signal }: QueryFunctionContext) => apiGet<ChartData>(chartUrl(symbol, period), signal),
      refetchInterval: QUOTE_POLL_MS,
    })),
    combine: combineMany<ChartData>,
  })
}

/** 종목 뉴스 / A stock's news */
export function useStockNews(symbol: string): QueryResult<NewsItem[]> {
  return useEnvelopeQuery(['stock-news', symbol], `/api/stocks/${path(symbol)}/news`, NEWS_POLL_MS)
}

/** 호가 (시뮬레이션) / The order book (simulated) */
export function useOrderBook(symbol: string): QueryResult<OrderBookData> {
  return useEnvelopeQuery(
    ['orderbook', symbol],
    `/api/stocks/${path(symbol)}/orderbook`,
    QUOTE_POLL_MS,
  )
}

/** 수급 (시뮬레이션) / Investor flows (simulated) */
export function useInvestors(symbol: string): QueryResult<InvestorsData> {
  return useEnvelopeQuery(
    ['investors', symbol],
    `/api/stocks/${path(symbol)}/investors`,
    QUOTE_POLL_MS,
  )
}

/*
 * AI 분석 훅은 여기 없다 / The AI analysis hooks do not live here.
 *
 * 두 AI 엔드포인트는 SSE(`phase`→`delta`*→`final`)를 흘리므로 `api/aiStream.ts`의 스트리밍 훅
 * (`useStockAIStream`/`useArticleAIStream`)이 담당한다 — react-query는 키마다 완결된 결과 하나를 캐시하는
 * 모델이라 진행 중 텍스트를 담을 자리가 없다. 그 파일이 "서버 상태는 react-query로만" 규칙의 유일한
 * 예외이며, 이 파일은 그 예외를 넓히지 않는다.
 * Both AI endpoints stream SSE (`phase`, deltas, `final`), so `api/aiStream.ts`'s hooks own them: react-query
 * caches one settled result per key and has nowhere to put in-flight text. That file is the single exception to
 * the "server state lives in react-query" rule, and this file does not widen it.
 */

/** 심볼을 경로 세그먼트로 / A symbol as a path segment */
function path(symbol: string): string {
  return encodeURIComponent(symbol)
}
