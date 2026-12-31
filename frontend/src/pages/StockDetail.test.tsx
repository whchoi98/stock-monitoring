/**
 * 종목 상세 페이지 테스트 — 심볼이 바뀔 때 AI 패널이 이전 종목의 분석을 물고 있지 않은지 고정한다.
 * StockDetail tests, pinning that the AI panel never carries a previous symbol's analysis over.
 *
 * **왜 이 테스트가 있는가** (Task 3 리뷰 finding #4): 스트리밍 훅의 상태는 마운트에 묶여 있다. 상세
 * 페이지는 `/stocks/:symbol` 한 라우트를 재사용하므로 심볼만 바뀌면 컴포넌트는 그대로 살아 있고, 키가
 * 없으면 AAPL의 분석이 MSFT 화면에 남는다(뒤늦게 도착한 final이 새 심볼의 상태로 들어가는 경로도 같다).
 * 그래서 이 페이지가 `key={symbol}`로 패널을 다시 마운트한다는 것이 계약이다.
 * **Why this test exists** (finding #4 of the Task 3 review): the streaming hook's state is tied to a mount.
 * The detail page reuses the single `/stocks/:symbol` route, so a symbol change leaves the component alive and,
 * without a key, AAPL's analysis lingers on MSFT's screen (a late final committing into the new symbol's state
 * is the same defect). The contract is therefore that this page remounts the panel via `key={symbol}`.
 *
 * 기본적으로 위젯 훅은 로딩으로 모킹해 jsdom에서 canvas를 만들지 않는다. 이전 URL 회귀는 실제 상세 쿼리와
 * 저장소를 사용하고 fetch 경계만 대체한다. 스트리밍 훅도 실물이다 — 실제 상태 유지가 검증 대상이다.
 * Widget hooks default to loading to avoid canvas in jsdom. Legacy URL regressions use the real detail query
 * and stores, stubbing only its fetch boundary. The streaming hook is real too: its state retention is under test.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useChart, useInvestors, useOrderBook, useStock, useStockNews } from '../api/queries.ts'
import type { StockDetail as StockDetailData } from '../api/types.ts'
import { ALERTS_KEY, alertsStore, type PriceAlert } from '../lib/alertsStore.ts'
import { watchlistStore } from '../lib/watchlistStore.ts'
import StockDetail from './StockDetail.tsx'

/** 위젯 훅의 로딩 상태 — 각 위젯은 스피너만 그린다 / The widget hooks' loading state; each widget draws only a spinner */
const LOADING = {
  data: undefined,
  asOf: undefined,
  marketOpen: undefined,
  isLoading: true,
  error: null,
}

vi.mock('../api/queries.ts', () => ({
  useStock: vi.fn(() => LOADING),
  useChart: vi.fn(() => LOADING),
  useOrderBook: vi.fn(() => LOADING),
  useInvestors: vi.fn(() => LOADING),
  useStockNews: vi.fn(() => LOADING),
  // 워치리스트 레일 — 상세가 로딩 중이면 마운트되지 않지만, 모듈 계약은 완전해야 한다 / The watchlist rail; not mounted while the detail loads, but the module contract must be complete
  useQuotes: () => LOADING,
  useSymbolUniverse: () => ({ quotes: [], isLoading: false, error: null }),
}))

const DETAIL: StockDetailData = {
  symbol: '259960.KS', name: 'Test stock', name_ko: '테스트 종목', market: 'kr', currency: 'KRW',
  price: 320_000, change: 1_000, change_pct: 0.31, open_price: 319_000, high: 321_000,
  low: 318_000, prev_close: 319_000, volume: 100, avg_volume: 200, market_cap: 0,
  week52_high: 360_000, week52_low: 270_000, day_change: 1_000, day_change_pct: 0.31,
  sector: '', pe_ratio: null, eps: null, dividend_yield: null, beta: null, pbr: null,
  returns: null, last_updated: null,
}
const clients: QueryClient[] = []

/** SSE 프레임 하나 / One SSE frame */
function sseFrame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
}

/** 완결된 SSE 본문을 한 번에 돌려주는 응답 / A response handing back one complete SSE body */
function sseResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

/** 상세 쿼리는 실물로 실행한다 — 별칭 요청은 404여야 정정 누락을 잡는다 / Run the real detail query; unexpected paths return 404 */
async function stubDetailApi(symbol: string) {
  const queries = await vi.importActual<typeof import('../api/queries.ts')>('../api/queries.ts')
  vi.mocked(useStock).mockImplementation(queries.useStock)
  const envelope = { asOf: '2026-09-13T00:00:00Z', marketOpen: false }
  const fetchMock = vi.fn<typeof fetch>((path) => {
    if (path === `/api/stocks/${symbol}`) {
      return Promise.resolve(new Response(JSON.stringify({ ...envelope, data: { ...DETAIL, symbol } })))
    }
    if (path === `/api/ai/stocks/${symbol}`) {
      return Promise.resolve(sseResponse(sseFrame('final', {
        ...envelope, data: { symbol, analysis: '이 종목의 분석입니다.' },
      })))
    }
    return Promise.resolve(new Response(JSON.stringify({ detail: 'unknown_symbol' }), { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/**
 * 읽기 루프가 본문을 모두 소화할 때까지 기다린다 / Wait until the read loop has digested the body.
 *
 * 루프는 청크마다 여러 마이크로태스크를 건너므로 매크로태스크 한 번으로 큐를 비운다. `act`로 감싸므로
 * 그 사이의 상태 갱신에 경고가 없다.
 * The loop hops several microtasks per chunk, so one macrotask drains the queue; the `act` wrapper keeps every
 * update inside an act scope.
 */
async function flush(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
  })
}

/**
 * 실제 라우트와 같은 자리에 페이지를 앉히고, 다른 종목으로 넘어갈 링크를 함께 둔다.
 * Mount the page where the real route puts it, with a link across to another symbol.
 *
 * 링크를 쓰는 이유: 라우트는 그대로 두고 파라미터만 바꿔야 실제 이동(대시보드→다른 종목)이 재현된다.
 * 트리를 다시 렌더하면 모든 것이 리마운트되어 검증할 결함이 사라진다.
 * The link matters: only a parameter change on the same route reproduces a real navigation. Re-rendering the
 * tree would remount everything and the defect under test would vanish.
 */
function renderDetail(symbol = 'AAPL', nextSymbol = 'MSFT') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: Infinity } },
  })
  clients.push(queryClient)
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/stocks/${symbol}`]}>
        <Link to={`/stocks/${nextSymbol}`}>{nextSymbol}로 이동</Link>
        <Routes>
          <Route path="/stocks/:symbol" element={<StockDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useStock).mockReturnValue(LOADING)
  localStorage.clear()
  alertsStore.reload()
  watchlistStore.reload()
})

afterEach(() => {
  cleanup()
  clients.splice(0).forEach((client) => client.clear())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('StockDetail', () => {
  it('심볼이 바뀌면 이전 종목의 AI 분석을 보여주지 않는다 / a symbol change never shows the previous symbol’s AI analysis', async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        sseResponse(
          sseFrame('phase', { phase: 'analyzing' }) +
            sseFrame('delta', { text: 'AAPL 전용 ' }) +
            sseFrame('final', {
              asOf: '2026-08-03T04:00:00+00:00',
              marketOpen: false,
              data: { symbol: 'AAPL', analysis: 'AAPL 전용 분석입니다.' },
            }),
        ),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    renderDetail()
    fireEvent.click(screen.getByRole('button', { name: 'AI 분석' }))
    await flush()

    expect(screen.getByText('AAPL 전용 분석입니다.')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/ai/stocks/AAPL')

    fireEvent.click(screen.getByRole('link', { name: 'MSFT로 이동' }))
    await flush()

    // 새 종목은 아무 것도 실행하지 않은 상태에서 시작한다 / The new symbol starts from a state where nothing ran
    expect(screen.queryByText('AAPL 전용 분석입니다.')).toBeNull()
    expect(screen.getByText('버튼을 누르면 이 종목에 대한 AI 분석을 생성합니다')).toBeTruthy()
    // 이동만으로 유료 호출이 다시 나가지도 않는다 / Navigating alone never fires the paid call again
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('심볼이 없으면 안내만 보여준다 / with no symbol it shows only a notice', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/stocks']}>
          <Routes>
            <Route path="/stocks" element={<StockDetail />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByText('종목을 지정해 주세요')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'AI 분석' })).toBeNull()
  })
})

describe('StockDetail failures', () => {
  it('종목 조회가 실패해도 워치리스트는 계속 돌기만 하지 않는다 / a failed detail does not leave the watchlist spinning', () => {
    vi.mocked(useStock).mockReturnValue({ ...LOADING, isLoading: false, error: new Error('down') })
    renderDetail('005930.KS')

    const rail = screen.getByRole('complementary', { name: '워치리스트' })
    // 시장은 심볼의 접미사로 정한다 / The market comes from the symbol suffix
    expect(within(rail).getByRole('button', { name: '한국' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('StockDetail legacy symbols', () => {
  it.each([
    ['259960.KQ', '259960.KS'],
    ['259960.kq', '259960.KS'],
    ['326030.KQ', '326030.KS'],
    ['323410.KQ', '323410.KS'],
    ['361610.KQ', '361610.KS'],
    ['352820.KQ', '352820.KS'],
  ])('%s 북마크는 정정된 상세·위젯·AI를 쓴다 / legacy bookmarks request the canonical symbol', async (legacy, canonical) => {
    const fetchMock = await stubDetailApi(canonical)

    renderDetail(legacy)

    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([`/api/stocks/${canonical}`])
    expect(await screen.findByRole('heading', { level: 1, name: /테스트 종목/ })).toBeTruthy()
    expect(vi.mocked(useChart)).toHaveBeenCalledWith(canonical, '1m')
    expect(vi.mocked(useStockNews)).toHaveBeenCalledWith(canonical)
    expect(vi.mocked(useOrderBook)).toHaveBeenCalledWith(canonical)
    expect(vi.mocked(useInvestors)).toHaveBeenCalledWith(canonical)

    fireEvent.click(screen.getByRole('button', { name: 'AI 분석' }))
    expect(await screen.findByText('이 종목의 분석입니다.')).toBeTruthy()
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      `/api/stocks/${canonical}`, `/api/ai/stocks/${canonical}`,
    ])
  })

  it.each(['247540.KQ', '247540.kq', '999999.KQ', '005930.KQ'])(
    '목록 밖 %s 요청은 바꾸지 않는다 / unlisted symbols keep their request path',
    async (symbol) => {
      const fetchMock = await stubDetailApi(symbol)

      renderDetail(symbol)

      expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([`/api/stocks/${symbol}`])
      expect(await screen.findByRole('heading', { level: 1, name: /테스트 종목/ })).toBeTruthy()
      expect(vi.mocked(useChart)).toHaveBeenCalledWith(symbol, '1m')
    },
  )

  it('이전 URL에서도 저장된 대기·발동 알림을 보여준다 / a legacy route keeps pending and fired alerts visible', async () => {
    const pending: PriceAlert = {
      id: '259960.KQ-original-pending', symbol: '259960.KQ', price: 330_000,
      direction: 'above', createdAt: 1_000,
    }
    const history: PriceAlert = {
      id: '259960.KQ-original-fired', symbol: '259960.KQ', price: 300_000,
      direction: 'below', createdAt: 500, triggeredAt: 2_000, triggeredPrice: 299_000,
    }
    const unrelated: PriceAlert = { ...pending, id: 'other-stock', symbol: '326030.KS', price: 999_000 }
    localStorage.setItem(ALERTS_KEY, JSON.stringify([pending, history, unrelated]))
    alertsStore.reload()
    await stubDetailApi('259960.KS')

    renderDetail('259960.KQ')
    fireEvent.click(await screen.findByRole('button', { name: '알림 1' }))

    expect(screen.getByText('대기')).toBeTruthy()
    expect(screen.getByText(/^발동 /)).toBeTruthy()
    expect(screen.getByRole('button', { name: '300,000 알림 삭제' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '999,000 알림 삭제' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '330,000 알림 삭제' }))
    expect(alertsStore.get()).toEqual([{ ...history, symbol: '259960.KS' }, unrelated])
  })

  it('별칭에서 정식 URL로 이동해도 같은 분석을 유지한다 / alias-to-canonical navigation retains the same analysis', async () => {
    const fetchMock = await stubDetailApi('259960.KS')
    renderDetail('259960.KQ', '259960.KS')
    fireEvent.click(screen.getByRole('button', { name: 'AI 분석' }))
    expect(await screen.findByText('이 종목의 분석입니다.')).toBeTruthy()

    fireEvent.click(screen.getByRole('link', { name: '259960.KS로 이동' }))
    await flush()

    expect(screen.getByText('이 종목의 분석입니다.')).toBeTruthy()
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      '/api/stocks/259960.KS', '/api/ai/stocks/259960.KS',
    ])
  })
})
