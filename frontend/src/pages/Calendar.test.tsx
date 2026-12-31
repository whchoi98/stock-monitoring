import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { EconomicEvent } from '../api/types.ts'
import { watchlistStore } from '../lib/watchlistStore.ts'
import { metrics, quote, renderPage, stubApi } from '../test/renderPage.tsx'
import Calendar from './Calendar.tsx'

function event(changes: Partial<EconomicEvent>): EconomicEvent {
  return {
    name: 'Unemployment Rate', name_ko: '실업률', country: 'US', at: '2027-01-02T13:30:00+00:00', period: 'Dec', unit: '%',
    actual: null, expected: null, previous: 4.1, major: true, unconfirmed: false, ...changes,
  }
}
const API = {
  '/api/market/calendar': [
    event({}),
    event({ name: 'Redbook YY', name_ko: null, major: false, at: '2027-01-03T13:55:00+00:00' }),
    event({ name: 'GDP', name_ko: '국내총생산', country: 'KR', at: '2027-01-04T23:00:00+00:00', unconfirmed: true }),
    event({ name: 'CPI', name_ko: '소비자물가', at: '2026-12-29T13:30:00+00:00', actual: 2.7, previous: 2.6 }),
  ],
  '/api/market/quotes?market=us': [quote('AAPL', { name_ko: '애플' }), quote('JPM', { name_ko: '제이피모간' })],
  '/api/market/quotes?market=kr': [quote('005930.KS', { name_ko: '삼성전자', market: 'kr' })],
  '/api/market/metrics?market=us': [
    metrics('AAPL', { earnings_at: '2027-01-02T21:00:00+00:00' }),
    metrics('JPM', { earnings_at: '2027-01-15T12:00:00+00:00', earnings_estimated: true }),
  ],
  '/api/market/metrics?market=kr': [metrics('005930.KS', { earnings_at: '2027-01-27T10:00:00+00:00', earnings_estimated: true })],
}
const schedule = () => within(screen.getByRole('region', { name: '앞으로의 일정' }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-31T05:00:00Z') })
  localStorage.clear()
  watchlistStore.reload()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('한국 날짜로 묶고 주요 지표만 먼저 보인다 / groups by the date in Seoul and starts with the major releases', async () => {
  stubApi(API)
  renderPage(<Calendar />)
  await waitFor(() => expect(schedule().getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
    expect.stringContaining('1월 2일'), expect.stringContaining('1월 3일'), expect.stringContaining('1월 5일'), expect.stringContaining('1월 15일'),
  ]))
  expect(schedule().getByText('애플').closest('.agenda-day')?.textContent).toContain('1월 3일')
  expect(schedule().queryByText('Redbook YY')).toBeNull()
  fireEvent.click(schedule().getByRole('checkbox', { name: '주요 지표만' }))
  expect(schedule().getByText('Redbook YY')).toBeTruthy()
})

it('확정되지 않은 일정은 예상으로 표시하고 시각을 숨긴다 / unsettled dates read as estimates with no time', async () => {
  stubApi(API)
  renderPage(<Calendar />)
  const gdp = (await screen.findByText('국내총생산')).closest('li')!
  expect(gdp.textContent).toContain('예상')
  expect(gdp.textContent).not.toMatch(/\d{2}:\d{2}/)
  expect(screen.getByText('실업률').closest('li')!.textContent).toContain('22:30')
  expect((await screen.findByText('제이피모간')).closest('li')!.textContent).toContain('예상')
})

it('종류, 국가, 기간, 관심 종목으로 좁힌다 / narrows by kind, country, range and watchlist', async () => {
  watchlistStore.set(['JPM'])
  stubApi(API)
  renderPage(<Calendar />)
  await screen.findByText('애플')
  fireEvent.click(schedule().getByRole('button', { name: '실적' }))
  expect(schedule().queryByText('실업률')).toBeNull()
  fireEvent.click(schedule().getByRole('checkbox', { name: '관심 종목만' }))
  expect(schedule().queryByText('애플')).toBeNull()
  expect(schedule().getByText('제이피모간')).toBeTruthy()
  fireEvent.click(schedule().getByRole('checkbox', { name: '관심 종목만' }))
  fireEvent.click(schedule().getByRole('button', { name: '한국' }))
  expect(screen.getByText('조건에 맞는 일정이 없습니다')).toBeTruthy()
  fireEvent.click(schedule().getByRole('button', { name: '전체 기간' }))
  expect(schedule().getByText('삼성전자')).toBeTruthy()
})

it('발표된 결과는 따로 보인다 / published results sit in their own panel', async () => {
  stubApi(API)
  renderPage(<Calendar />)
  const results = within(await screen.findByRole('region', { name: '최근 발표 결과' }))
  const row = (await results.findByText('소비자물가')).closest('tr')!
  expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['미국', '12.29', '2.7%', '2.6%'])
})

it('경제지표만 실패해도 실적 일정은 남는다 / earnings survive a failed economic calendar', async () => {
  stubApi({ ...API, '/api/market/calendar': 503 })
  renderPage(<Calendar />)
  expect(await screen.findByText('애플')).toBeTruthy()
  expect((await screen.findAllByText('경제지표 일정을 불러오지 못했습니다')).length).toBeGreaterThan(0)
})
