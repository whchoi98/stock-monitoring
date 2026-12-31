import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'

import { useStock } from '../../api/queries.ts'
import type { StockDetail } from '../../api/types.ts'
import { StockHeader } from './StockHeader.tsx'

vi.mock('../../api/queries.ts', () => ({ useStock: vi.fn() }))

const DETAIL: StockDetail = {
  symbol: 'NVDA', name: 'Nvidia', name_ko: '엔비디아', market: 'us', currency: 'USD',
  price: 190.5, change: 2.8, change_pct: 1.5, open_price: 188, high: 191, low: 187, prev_close: 187.7,
  volume: 12000, avg_volume: 15000, market_cap: 4.6e12, week52_high: 250, week52_low: 150,
  day_change: 2.8, day_change_pct: 1.5, sector: 'Semiconductor', pe_ratio: 28, eps: 7,
  dividend_yield: 0.5, beta: 1.2, pbr: 30, returns: null, last_updated: null,
}

it('국가는 한 번만, 업종은 한국어로 표시한다 / names the country once and the sector in Korean', () => {
  vi.mocked(useStock).mockReturnValue({ data: DETAIL, asOf: undefined, marketOpen: false, isLoading: false, error: null })
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}><MemoryRouter><StockHeader symbol="NVDA" /></MemoryRouter></QueryClientProvider>,
  )

  expect([...container.querySelectorAll('.qh-symbol-row .badge')].map((badge) => badge.textContent)).toEqual(['미국', '반도체'])
  expect(screen.queryByText('US')).toBeNull()
  expect(screen.getByRole('link', { name: '비교' }).getAttribute('href')).toBe('/compare?s=NVDA')
})
