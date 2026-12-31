import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import type { GlobalAsset } from '../api/types.ts'
import { renderPage, stubApi } from '../test/renderPage.tsx'
import GlobalMarkets from './GlobalMarkets.tsx'

function asset(symbol: string, name: string, group: GlobalAsset['group'], changes: Partial<GlobalAsset> = {}): GlobalAsset {
  return { symbol, name, group, unit: '', value: 100, change: 1, change_pct: 1, week52_high: 200, week52_low: 50, ...changes }
}
const ASSETS = [
  asset('^GSPC', 'S&P 500', 'americas'), asset('^N225', '닛케이 225', 'asia'), asset('^FTSE', '영국 FTSE 100', 'europe'),
  asset('KRW=X', '원/달러', 'fx', { unit: 'KRW', value: 1329.59, change_pct: -0.39 }),
  asset('^IRX', '13주', 'rates', { unit: '%', value: 4.303, change: -0.022, week52_low: null }), asset('^FVX', '5년', 'rates', { unit: '%', value: 4.87, week52_low: null }),
  asset('^TNX', '10년', 'rates', { unit: '%', value: 5.056, week52_low: null }), asset('^TYX', '30년', 'rates', { unit: '%', value: 5.471, week52_low: null }),
  asset('CL=F', 'WTI 원유', 'commodity', { unit: 'USD' }), asset('BTC-USD', '비트코인', 'crypto', { unit: 'USD', week52_low: null }), asset('ETH-USD', '이더리움', 'crypto', { unit: 'USD' }),
  asset('SPY', 'S&P 500', 'etf_us', { unit: 'USD' }), asset('069500.KS', 'KODEX 200', 'etf_kr', { unit: 'KRW', value: 79720 }),
]
const panel = (name: string) => within(screen.getByRole('region', { name }))

afterEach(() => vi.unstubAllGlobals())

it('묶음마다 값과 변동을 단위에 맞게 보인다 / shows each group in its own units', async () => {
  stubApi({ '/api/market/global': ASSETS })
  renderPage(<GlobalMarkets />)
  await waitFor(() => expect(panel('세계 지수').getByText('닛케이 225')).toBeTruthy())
  expect(panel('세계 지수').getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['미주', '아시아', '유럽'])
  expect(panel('환율').getByText('1,329.59원')).toBeTruthy()
  expect(panel('미국 국채 금리').getByText('-2.2bp')).toBeTruthy()
  expect(panel('미국 국채 금리').getByText('+0.753%p')).toBeTruthy()
  expect(panel('한국 상장 ETF').getByText('79,720원')).toBeTruthy()
})

it('52주 범위를 아무도 모르는 묶음에는 그 칸을 만들지 않는다 / a group with no known range has no range column', async () => {
  stubApi({ '/api/market/global': ASSETS })
  renderPage(<GlobalMarkets />)
  await waitFor(() => expect(panel('가상자산').getByText('비트코인')).toBeTruthy())
  expect(panel('미국 국채 금리').queryAllByText('—')).toEqual([])
  // 일부만 모르면 그 줄만 대시다 / When only some are unknown, just those rows show a dash
  expect(panel('가상자산').getAllByText('—')).toHaveLength(1)
  expect(panel('가상자산').getAllByRole('img', { name: /52주 범위/ })).toHaveLength(1)
})

it('첫 조회가 실패하면 이유와 다시 시도를 준다 / a failed first load offers a retry', async () => {
  stubApi({ '/api/market/global': 503 })
  renderPage(<GlobalMarkets />)
  expect(await screen.findByText('글로벌 시세를 불러오지 못했습니다')).toBeTruthy()
  expect(screen.getByRole('button', { name: '다시 시도' })).toBeTruthy()
})
