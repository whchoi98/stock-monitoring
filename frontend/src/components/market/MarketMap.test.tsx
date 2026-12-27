/**
 * 시장 지도 테스트 — 타일의 링크·이름·색 농도, 제외 안내, 상세 줄, 오류. 배치 계산은 `lib/marketMap.test.ts`가 덮는다.
 * Market map tests: a tile's link, name and colour strength, the exclusion note, the readout and errors. The layout
 * itself is covered by `lib/marketMap.test.ts`.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'

import { type QueryResult, useQuotes } from '../../api/queries.ts'
import type { Quote } from '../../api/types.ts'
import { MarketMap } from './MarketMap.tsx'

vi.mock('../../api/queries.ts', () => ({ useQuotes: vi.fn() }))

const QUOTES: Quote[] = [
  { symbol: 'NVDA', name: 'Nvidia', name_ko: '엔비디아', price: 190.5, change: 2.8, change_pct: 1.5, volume: 1, market: 'us', currency: 'USD', sector: 'Technology', market_cap: 4.6e12 },
  { symbol: 'JPM', name: 'JPMorgan', name_ko: null, price: 300, change: -15, change_pct: -4.76, volume: 1, market: 'us', currency: 'USD', sector: 'Financial', market_cap: 8e11 },
  { symbol: 'NEW', name: 'NewCo', price: 10, change: 0, change_pct: 0, volume: 1, market: 'us', currency: 'USD', sector: 'Technology', market_cap: null },
]

function show(over: Partial<QueryResult<Quote[]>> = {}) {
  vi.mocked(useQuotes).mockReturnValue({ data: QUOTES, asOf: undefined, marketOpen: false, isLoading: false, error: null, ...over })
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <MarketMap market="us" />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => localStorage.clear())

it('타일은 종목 화면으로 가고 등락폭만큼 색이 진하다 / a tile links to its stock and is coloured by its move', () => {
  show()
  const up = screen.getByRole('link', { name: '엔비디아 +1.50%, 시가총액 $4.60T' })
  expect(up.getAttribute('href')).toBe('/stocks/NVDA')
  expect(up.classList.contains('up')).toBe(true)
  expect(up.style.getPropertyValue('--heat')).toBe('30.0%')

  const down = screen.getByRole('link', { name: /^JPMorgan -4.76%/ })
  expect(down.classList.contains('down')).toBe(true)
  expect(down.style.getPropertyValue('--heat')).toBe('60.0%')
})

it('시가총액이 없는 종목은 빼고 그 수를 알린다 / symbols without a cap are left out and counted', () => {
  show()
  expect(screen.queryByRole('link', { name: /NewCo/ })).toBeNull()
  expect(screen.getByText(/시가총액이 없는 1종목 제외/)).toBeTruthy()
})

it('타일을 가리키면 아래 줄에 값이 나오고 벗어나면 돌아간다 / pointing at a tile fills the readout; leaving restores it', () => {
  const { container } = show()
  const readout = () => container.querySelector('.map-readout')!.textContent
  fireEvent.pointerEnter(screen.getByRole('link', { name: /^JPMorgan/ }))
  expect(readout()).toContain('JPMorgan')
  expect(readout()).toContain('300.00')
  fireEvent.pointerLeave(container.querySelector('.map')!)
  expect(readout()).toContain('면적은 시가총액')
})

it('시세 조회가 실패하면 오류를 보여준다 / shows an error when quotes fail', () => {
  show({ data: undefined, error: new Error('down') })
  expect(screen.getByRole('alert').textContent).toContain('시장 지도를 불러오지 못했습니다')
})

it('시가총액이 하나도 없으면 빈 안내를 보여준다 / says so when no symbol has a cap', () => {
  show({ data: [QUOTES[2]] })
  expect(screen.getByText('시가총액 데이터가 없습니다')).toBeTruthy()
})
