import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { alertsStore } from '../lib/alertsStore.ts'
import { portfolioStore } from '../lib/portfolioStore.ts'
import { quote, renderPage, stubApi } from '../test/renderPage.tsx'
import Portfolio from './Portfolio.tsx'

const overview = (rate: boolean) => ({
  indices: [], summary: {}, sectors: {},
  indicators: rate ? [{ symbol: 'KRW=X', name: 'USD/KRW', value: 1000, change: 0, change_pct: 0, unit: 'W' }] : [],
})
const API = {
  '/api/market/overview': overview(true),
  '/api/market/quotes?market=us': [quote('AAPL', { name: 'Apple', name_ko: '애플', price: 100, change: 2 })],
  '/api/market/quotes?market=kr': [
    quote('005930.KS', { name_ko: '삼성전자', market: 'kr', currency: 'KRW', price: 1000, change: -10, sector: 'Semiconductor' }),
  ],
}
const stat = (name: string) => screen.queryAllByText(name).map((item) => item.closest('.stat')?.textContent).find(Boolean)

beforeEach(() => {
  localStorage.clear()
  portfolioStore.reload()
  alertsStore.reload()
})
afterEach(() => vi.unstubAllGlobals())

it('종목을 골라 수량과 단가를 넣으면 평가한다 / adding a holding values it', async () => {
  const fetched = stubApi(API)
  renderPage(<Portfolio />)
  expect(screen.getByText('아직 등록한 종목이 없습니다')).toBeTruthy()

  const picker = screen.getByRole('combobox', { name: '종목 선택' })
  fireEvent.focus(picker)
  fireEvent.change(picker, { target: { value: '애플' } })
  fireEvent.click(await screen.findByRole('option', { name: /애플/ }))
  fireEvent.change(screen.getByRole('spinbutton', { name: '보유 수량' }), { target: { value: '10' } })
  fireEvent.change(screen.getByRole('spinbutton', { name: '평균 단가 (USD)' }), { target: { value: '80' } })
  fireEvent.click(screen.getByRole('button', { name: '추가' }))

  await waitFor(() => expect(stat('평가금액')).toContain('1,000,000원'))
  expect(stat('평가손익')).toContain('+200,000원')
  expect(stat('평가손익')).toContain('+25.00%')
  expect(portfolioStore.get()).toEqual([{ symbol: 'AAPL', quantity: 10, avgPrice: 80 }])
  // 보유 내역은 서버로 보내지 않는다 / Holdings never leave the browser
  expect(fetched.mock.calls.every(([url, init]) => !String(url).includes('80') && (init?.method ?? 'GET') === 'GET')).toBe(true)
})

it('잘못된 수량은 저장하지 않고 알린다 / rejects an invalid quantity', async () => {
  stubApi(API)
  renderPage(<Portfolio />)
  fireEvent.click(screen.getByRole('button', { name: '추가' }))
  expect(screen.getByRole('alert').textContent).toBe('종목을 먼저 선택하세요')
  const picker = screen.getByRole('combobox', { name: '종목 선택' })
  fireEvent.focus(picker)
  fireEvent.change(picker, { target: { value: '애플' } })
  fireEvent.click(await screen.findByRole('option', { name: /애플/ }))
  fireEvent.change(screen.getByRole('spinbutton', { name: '보유 수량' }), { target: { value: '0' } })
  fireEvent.click(screen.getByRole('button', { name: '추가' }))
  expect(screen.getByRole('alert').textContent).toBe('수량과 단가에 0보다 큰 숫자를 입력하세요')
  expect(portfolioStore.get()).toEqual([])
})

it('수정하고, 삭제한 종목을 되돌린다 / edits a holding and undoes a removal', async () => {
  portfolioStore.set([{ symbol: 'AAPL', quantity: 10, avgPrice: 80 }, { symbol: '005930.KS', quantity: 100, avgPrice: 2000 }])
  stubApi(API)
  renderPage(<Portfolio />)
  fireEvent.click(await screen.findByRole('button', { name: '애플 수정' }))
  const quantity = screen.getByRole('spinbutton', { name: '보유 수량' }) as HTMLInputElement
  expect(quantity.value).toBe('10')
  fireEvent.change(quantity, { target: { value: '5' } })
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  expect(portfolioStore.get()[0]).toEqual({ symbol: 'AAPL', quantity: 5, avgPrice: 80 })

  fireEvent.click(screen.getByRole('button', { name: '애플 삭제' }))
  expect(portfolioStore.get()).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: '되돌리기' }))
  expect(portfolioStore.get().map((h) => h.symbol)).toEqual(['AAPL', '005930.KS'])
})

it('환율이 없으면 통화를 섞어 더하지 않는다 / never adds currencies together without a rate', async () => {
  portfolioStore.set([{ symbol: 'AAPL', quantity: 10, avgPrice: 80 }, { symbol: '005930.KS', quantity: 100, avgPrice: 2000 }])
  stubApi({ ...API, '/api/market/overview': overview(false) })
  renderPage(<Portfolio />)
  expect(await screen.findByText('원/달러 환율을 받지 못해 통화별로 나눠 보여 줍니다')).toBeTruthy()
  expect(screen.getByText('평가금액 (달러)').closest('.stat')?.textContent).toContain('$1,000.00')
  expect(screen.getByText('평가금액 (원)').closest('.stat')?.textContent).toContain('100,000원')
})

it('시세를 받지 못한 종목은 합계에서 뺐다고 알린다 / says which holdings the totals leave out', async () => {
  portfolioStore.set([{ symbol: 'AAPL', quantity: 10, avgPrice: 80 }, { symbol: 'GONE', quantity: 1, avgPrice: 1 }])
  stubApi(API)
  renderPage(<Portfolio />)
  expect(await screen.findByText('시세를 받지 못한 종목은 합계에서 뺐습니다: GONE')).toBeTruthy()
})

it('등록한 가격 알림을 모아 보이고 지운다 / lists every price alert and removes one', async () => {
  alertsStore.set([{ id: 'a', symbol: 'AAPL', price: 110, direction: 'above', createdAt: 1 }])
  stubApi(API)
  renderPage(<Portfolio />)
  const panel = within(screen.getByRole('region', { name: '가격 알림' }))
  await waitFor(() => expect(panel.getByRole('listitem').textContent).toContain('+10.00%'))
  fireEvent.click(panel.getByRole('button', { name: '애플 110.00 알림 삭제' }))
  expect(alertsStore.get()).toEqual([])
  expect(panel.getByText(/등록한 알림이 없습니다/)).toBeTruthy()
})
