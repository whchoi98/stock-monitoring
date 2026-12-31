/**
 * NewsList 테스트 — 시각 열과 두 링크 분기. 분기 규칙 자체는 NewsFeed/StockNews 테스트가 함께 덮는다.
 * NewsList tests: the time column and the two link branches (the branch rule is also covered by the feed tests).
 */
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { NewsItem } from '../../api/types.ts'
import { NewsList } from './NewsList.tsx'

const DIRECT: NewsItem = {
  id: 'direct',
  title: 'Fed holds rates steady',
  link: 'https://finance.yahoo.com/news/fed-holds.html',
  source: 'Yahoo Finance',
  published: '2026-08-03T04:00:00Z',
  language: 'en',
}

const WRAPPED: NewsItem = {
  id: 'wrapped',
  title: '코스피 사상 최고치',
  link: 'https://news.google.com/rss/articles/CBMiQXdyYXBwZWQ?oc=5',
  source: '연합뉴스',
  published: 'not-a-date',
  language: 'ko',
}

function renderList(items: NewsItem[]) {
  const view = render(
    <MemoryRouter>
      <NewsList items={items} />
    </MemoryRouter>,
  )
  const row = (title: string) =>
    Array.from(view.container.querySelectorAll<HTMLAnchorElement>('a.news-item')).find(
      (a) => a.querySelector('.news-title')?.textContent === title,
    )!
  return { ...view, row }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('NewsList', () => {
  it('오늘 기사는 시각만, 지난 기사는 날짜까지 한 곳에만 보인다 / the time appears once, with the date only for earlier days', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-08-03T09:00:00Z') })
    const EARLIER = { ...DIRECT, id: 'earlier', title: '어제 기사', published: '2026-08-02T04:00:00Z' }
    const { row } = renderList([DIRECT, EARLIER])
    expect(row(DIRECT.title).querySelector('.news-time')?.textContent).toBe('13:00')
    expect(row(EARLIER.title).querySelector('.news-time')?.textContent).toBe('8.2 13:00')
    expect(row(DIRECT.title).querySelector('.news-meta')?.textContent).toBe('Yahoo Finance')
  })

  it('파싱 불가한 시각은 빈 열을 남긴다 (행은 그대로) / an unparseable time leaves the column empty but keeps the row', () => {
    const { row } = renderList([WRAPPED])
    expect(row(WRAPPED.title).querySelector('.news-time')?.textContent).toBe('')
    expect(row(WRAPPED.title).querySelector('.news-meta')?.textContent).toBe('연합뉴스 · 원문 보기')
  })

  it('분석 가능 항목은 앱 안으로, 불가 항목은 새 탭으로 / analyzable items stay in-app, others open a new tab', () => {
    const { row } = renderList([DIRECT, WRAPPED])
    expect(row(DIRECT.title).getAttribute('href')?.startsWith('/articles?')).toBe(true)
    expect(row(DIRECT.title).getAttribute('target')).toBeNull()
    expect(row(DIRECT.title).getAttribute('rel')).toBe('nofollow')
    expect(row(WRAPPED.title).getAttribute('href')).toBe(WRAPPED.link)
    expect(row(WRAPPED.title).getAttribute('target')).toBe('_blank')
    expect(row(WRAPPED.title).getAttribute('rel')).toBe('noreferrer')
  })
})
