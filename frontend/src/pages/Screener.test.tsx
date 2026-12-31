import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { metrics, quote, renderPage, stubApi } from '../test/renderPage.tsx'
import Screener from './Screener.tsx'

const US = [
  quote('AAPL', { name: 'Apple', name_ko: '애플', change_pct: 5, market_cap: 5e12 }),
  quote('MSFT', { name: 'Microsoft', name_ko: '마이크로소프트', change_pct: -1, market_cap: 4e12, sector: 'Energy' }),
  quote('KO', { name: 'Coca-Cola', name_ko: '코카콜라', change_pct: 0.2, market_cap: 3e11 }),
  quote('TSLA', { market_cap: 2e11 }), quote('NVDA', { market_cap: 1e11 }),
]
const US_METRICS = [metrics('AAPL'), metrics('MSFT', { pe_ratio: 10 }), metrics('KO', { dividend_yield: 3.4 }), metrics('TSLA'), metrics('NVDA')]
const KR = [quote('005930.KS', { name: 'Samsung Electronics', name_ko: '삼성전자', market: 'kr', currency: 'KRW', price: 72000 })]
const API = {
  '/api/market/quotes?market=us': US, '/api/market/quotes?market=kr': KR,
  '/api/market/metrics?market=us': US_METRICS, '/api/market/metrics?market=kr': [metrics('005930.KS', { pe_ratio: null })],
}

const names = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getByRole('rowheader').querySelector('a')?.textContent)
const preset = (name: RegExp) => screen.getByRole('button', { name })

afterEach(() => vi.unstubAllGlobals())

it('조건을 누르면 맞는 종목만 남고 주소에 남는다 / a preset narrows the table and lives in the address', async () => {
  stubApi(API)
  renderPage(<Screener />, '/screener')
  await waitFor(() => expect(names()).toEqual(['애플', '마이크로소프트', '코카콜라', 'TSLA', 'NVDA']))
  expect(screen.getByRole('heading', { level: 1, name: '종목 찾기' })).toBeTruthy()

  await waitFor(() => expect(preset(/^고배당/).textContent).toBe('고배당1'))
  fireEvent.click(preset(/^고배당/))
  expect(names()).toEqual(['코카콜라'])
  expect(screen.getByText('마지막 배당을 1년으로 환산한 수익률이 3% 이상인 종목. 특별배당이 있었으면 실제보다 높게 나옵니다')).toBeTruthy()
  expect(screen.getByLabelText('현재 주소').textContent).toBe('/screener?p=dividend')
})

it('한국 시장에는 PER 조건과 열이 없다 / KR has neither the PE preset nor its column', async () => {
  stubApi(API)
  renderPage(<Screener />, '/screener?market=kr&p=value')
  await waitFor(() => expect(names()).toEqual(['삼성전자']))
  expect(screen.queryByRole('button', { name: /^저PER/ })).toBeNull()
  expect(screen.queryByRole('columnheader', { name: 'PER' })).toBeNull()
  expect(preset(/^전체/).getAttribute('aria-pressed')).toBe('true')
})

it('지표만 실패하면 시세 조건은 계속 쓸 수 있다 / price presets survive a metrics failure', async () => {
  stubApi({ ...API, '/api/market/metrics?market=us': 503 })
  renderPage(<Screener />, '/screener')
  await waitFor(() => expect(names()).toHaveLength(5))
  fireEvent.click(preset(/^급등/))
  expect(names()).toEqual(['애플'])
  fireEvent.click(preset(/^고배당/))
  await screen.findByText('종목 지표를 불러오지 못했습니다')
  expect(screen.queryByText('조건에 맞는 종목이 없습니다')).toBeNull()
})

it('지표 조회가 실패하면 조건과 관계없이 알린다 / a metrics failure is announced under any preset', async () => {
  stubApi({ ...API, '/api/market/metrics?market=us': 503 })
  renderPage(<Screener />, '/screener')
  await waitFor(() => expect(names()).toHaveLength(5))
  expect(await screen.findByText('종목 지표를 불러오지 못했습니다')).toBeTruthy()
  expect(names()).toHaveLength(5)
})

it('지표를 기다리는 동안 값이 없는 것처럼 보이지 않는다 / pending metrics do not look like missing values', async () => {
  const answer = stubApi(API).getMockImplementation()!
  vi.stubGlobal('fetch', vi.fn<typeof fetch>((input, init) =>
    String(input).startsWith('/api/market/metrics') ? new Promise<Response>(() => {}) : answer(input, init)))
  renderPage(<Screener />, '/screener')
  await waitFor(() => expect(names()).toHaveLength(5))
  expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true')
  expect(screen.queryAllByText('—')).toEqual([])
})

it('고른 종목을 비교 화면으로 넘기고 다섯 개에서 멈춘다 / hands up to five stocks to the comparison', async () => {
  stubApi({ ...API, '/api/market/quotes?market=us': [...US, quote('V', { market_cap: 5e10 })] })
  renderPage(<Screener />, '/screener')
  await waitFor(() => expect(names()).toHaveLength(6))
  const box = (name: string) => screen.getByRole('checkbox', { name: `${name} 비교에 추가` }) as HTMLInputElement
  fireEvent.click(box('애플'))
  expect(screen.queryByRole('link', { name: /비교하기/ })).toBeNull()
  fireEvent.click(box('코카콜라'))
  expect(screen.getByRole('link', { name: '2종목 비교하기' }).getAttribute('href')).toBe('/compare?s=AAPL,KO')
  fireEvent.click(box('TSLA'))
  fireEvent.click(box('NVDA'))
  expect(box('마이크로소프트').disabled).toBe(false)
  fireEvent.click(box('V'))
  expect(box('마이크로소프트').disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: '선택 해제' }))
  expect(box('마이크로소프트').disabled).toBe(false)
})

it('열 머리로 정렬하고 업종과 이름으로 거른다 / sorts by header and filters by sector and name', async () => {
  stubApi(API)
  renderPage(<Screener />, '/screener')
  await waitFor(() => expect(names()).toHaveLength(5))
  await waitFor(() => expect(screen.getAllByText('10.0')).toHaveLength(1))
  fireEvent.click(screen.getByRole('button', { name: 'PER' }))
  fireEvent.click(screen.getByRole('button', { name: /^PER/ }))
  expect(names()[0]).toBe('마이크로소프트')
  fireEvent.change(screen.getByRole('combobox', { name: '업종' }), { target: { value: 'Energy' } })
  expect(names()).toEqual(['마이크로소프트'])
  fireEvent.change(screen.getByRole('searchbox', { name: '종목 이름' }), { target: { value: '애플' } })
  expect(screen.getByText('조건에 맞는 종목이 없습니다')).toBeTruthy()
})
