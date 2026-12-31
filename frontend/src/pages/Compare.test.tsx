import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { ChartData, StockDetail } from '../api/types.ts'
import { COMPARE_THEMES, THEME_GROUPS } from '../lib/compareThemes.ts'
import { watchlistStore } from '../lib/watchlistStore.ts'
import { metrics, quote, renderPage, stubApi } from '../test/renderPage.tsx'
import Compare from './Compare.tsx'

function detail(symbol: string, changes: Partial<StockDetail> = {}): StockDetail {
  return {
    symbol, name: symbol, name_ko: null, market: 'us', currency: 'USD', price: 100, change: 1, change_pct: 1, open_price: 1, high: 1,
    low: 1, prev_close: 1, volume: 2000, avg_volume: 1000, market_cap: 1e12, week52_high: 200, week52_low: 50, day_change: 1,
    day_change_pct: 1, sector: 'Technology', pe_ratio: 25.5, eps: 1, dividend_yield: 0.5, beta: 1.1, pbr: 3,
    returns: { '1w': 1, '1m': -2, '3m': 3, '1y': null }, last_updated: null, ...changes,
  }
}
function chart(symbol: string, closes: number[]): ChartData {
  return {
    symbol, period: '3m', ma5: [], ma20: [], signals: [],
    candles: closes.map((close, index) => ({ time: `2026-01-0${index + 1}`, open: close, high: close, low: close, close, volume: 1 })),
  }
}
const API = {
  '/api/stocks/AAPL/chart': chart('AAPL', [100, 110, 120]), '/api/stocks/MSFT/chart': chart('MSFT', [200, 190, 180]),
  '/api/stocks/AAPL': detail('AAPL', { name_ko: '애플' }), '/api/stocks/MSFT': detail('MSFT', { name_ko: '마이크로소프트' }),
  '/api/market/metrics?market=us': [metrics('AAPL', { analyst_rating: 1.4 }), metrics('MSFT')],
  '/api/market/quotes?market=us': [quote('AAPL', { name_ko: '애플' }), quote('NVDA', { name_ko: '엔비디아' })],
  '/api/market/quotes?market=kr': [],
}
const address = () => screen.getByLabelText('현재 주소').textContent

beforeEach(() => {
  localStorage.clear()
  watchlistStore.reload()
})
afterEach(() => vi.unstubAllGlobals())

it('종목이 없으면 묶음을 제안하고 고르면 주소에 담는다 / offers ready-made sets while empty', () => {
  stubApi(API)
  renderPage(<Compare />, '/compare')
  expect(screen.queryByRole('button', { name: '관심 종목으로 비교' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /^미국과 한국 반도체/ }))
  expect(address()).toBe('/compare?s=NVDA,AVGO,005930.KS,000660.KS')
})

it.each([
  ['미국 대형 기술주', 'AAPL,MSFT,GOOGL,AMZN,NVDA'],
  ['생성형 AI', 'ANT,AMZN,GOOGL,MSFT,META'],
])('%s 묶음은 다섯 종목을 모두 비교한다 / the set compares all five', (label, symbols) => {
  stubApi(API)
  renderPage(<Compare />, '/compare')
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }))
  expect(address()).toBe(`/compare?s=${symbols}`)
})

it('테마를 묶음별로 보이고 고른 묶음은 주소에 남는다 / lists themes by group and keeps the chosen group in the address', () => {
  stubApi(API)
  renderPage(<Compare />, '/compare')
  const groups = within(screen.getByRole('group', { name: '테마 묶음 선택' }))
  expect(groups.getByRole('button', { name: `전체 ${COMPARE_THEMES.length}` }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(THEME_GROUPS.length)
  fireEvent.click(groups.getByRole('button', { name: /^금융/ }))
  expect(address()).toBe('/compare?theme=finance')
  expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['금융'])
  expect(screen.queryByRole('button', { name: /^생성형 AI/ })).toBeNull()
  // 카드에는 시장과 종목 이름이 함께 있다 / A card names its market and stocks
  expect(screen.getByRole('button', { name: /^투자은행/ }).textContent).toBe('투자은행미국골드만삭스, 모건스탠리, UBS')
  fireEvent.click(groups.getByRole('button', { name: /^전체/ }))
  expect(address()).toBe('/compare')
})

it('비교 화면에서 기간을 유지한 채 테마 목록으로 돌아간다 / returns to the themes and keeps the period', () => {
  stubApi(API)
  renderPage(<Compare />, '/compare?s=AAPL,MSFT&period=1y')
  fireEvent.click(screen.getByRole('link', { name: '테마 목록' }))
  expect(address()).toBe('/compare?period=1y')
  fireEvent.click(screen.getByRole('button', { name: /^금융/ }))
  fireEvent.click(screen.getByRole('button', { name: /^투자은행/ }))
  expect(address()).toBe('/compare?s=GS,MS,UBS&period=1y')
})

it('뒤늦게 상장한 종목이 비교 기간을 줄이면 이유를 밝힌다 / says why a late listing shortens the comparison', async () => {
  const early = chart('AAPL', [100, 110, 120])
  early.candles[0].time = '2025-10-01'
  stubApi({ ...API, '/api/stocks/AAPL/chart': early })
  renderPage(<Compare />, '/compare?s=AAPL,MSFT')
  expect(await screen.findByText(/마이크로소프트의 가격 자료가 이날부터 있어/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '마이크로소프트 빼기' }))
  await waitFor(() => expect(screen.queryByText(/가격 자료가 이날부터 있어/)).toBeNull())
})

it('관심 종목이 둘 이상이면 앞의 다섯 개로 시작할 수 있다 / starts from the first five watched stocks', () => {
  watchlistStore.set(['AAPL', 'MSFT', 'KO', 'V', 'MA', 'JPM'])
  stubApi(API)
  renderPage(<Compare />, '/compare')
  fireEvent.click(screen.getByRole('button', { name: /^관심 종목/ }))
  expect(address()).toBe('/compare?s=AAPL,MSFT,KO,V,MA')
})

it('시작일부터의 등락률과 지표를 나란히 보인다 / shows returns from the start and the metrics side by side', async () => {
  stubApi(API)
  const { container } = renderPage(<Compare />, '/compare?s=AAPL,MSFT')
  const legend = within(await screen.findByRole('list', { name: '비교 중인 종목' }))
  await waitFor(() => expect(legend.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    expect.stringContaining('+20.00%'), expect.stringContaining('-10.00%'),
  ]))
  expect(container.querySelectorAll('.cmp-line')).toHaveLength(2)

  const row = (name: string) => within(screen.getByRole('rowheader', { name }).closest('tr')!).getAllByRole('cell').map((cell) => cell.textContent)
  expect(row('PER')).toEqual(['25.5', '25.5'])
  expect(row('1년 수익률')).toEqual(['—', '—'])
  expect(row('거래량 배율')).toEqual(['2.0배', '2.0배'])
  await waitFor(() => expect(row('애널리스트 의견')).toEqual(['적극 매수 1.4', '매수 2.2']))
})

it('종목을 빼도 남은 종목의 색은 바뀌지 않는다 / removing a stock never repaints the others', async () => {
  stubApi(API)
  const { container } = renderPage(<Compare />, '/compare?s=AAPL,MSFT')
  await waitFor(() => expect(container.querySelectorAll('.cmp-line')).toHaveLength(2))
  const colour = () => container.querySelector<SVGPathElement>('.cmp-line[data-symbol="MSFT"]')!.style.stroke
  const before = colour()
  fireEvent.click(screen.getByRole('button', { name: '애플 빼기' }))
  expect(address()).toBe('/compare?s=MSFT')
  expect(colour()).toBe(before)
})

it('종목을 더하고 기간을 바꾼다 / adds a stock and changes the period', async () => {
  const fetched = stubApi(API)
  renderPage(<Compare />, '/compare?s=AAPL')
  const picker = screen.getByRole('combobox', { name: '비교할 종목 추가' })
  fireEvent.focus(picker)
  fireEvent.change(picker, { target: { value: '엔비' } })
  fireEvent.click(await screen.findByRole('option', { name: /엔비디아/ }))
  expect(address()).toBe('/compare?s=AAPL,NVDA')
  fireEvent.click(screen.getByRole('button', { name: '1년' }))
  expect(address()).toBe('/compare?s=AAPL,NVDA&period=1y')
  await waitFor(() => expect(fetched.mock.calls.some(([url]) => String(url).includes('/AAPL/chart?period=1y'))).toBe(true))
})

it('지원하지 않는 종목만 따로 알리고 나머지는 그린다 / reports an unknown symbol and still draws the rest', async () => {
  stubApi(API)
  const { container } = renderPage(<Compare />, '/compare?s=AAPL,ZZZZ')
  await waitFor(() => expect(container.querySelectorAll('.cmp-line')).toHaveLength(1))
  expect(await screen.findByText('지원하지 않는 종목')).toBeTruthy()
})
