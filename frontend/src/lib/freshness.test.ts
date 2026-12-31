/** 화면의 갱신 주기가 서버 캐시 TTL과 같은지 — 한쪽만 바뀌면 실패한다 / The cycles match the server's cache TTLs; changing one side fails here */
import { describe, expect, it } from 'vitest'

import config from '../../../backend/app/core/config.py?raw'
import stocks from '../../../backend/app/api/stocks.py?raw'
import {
  CALENDAR_CYCLE_MS, CHART_CYCLE_MS, COMPANY_NEWS_CYCLE_MS, FUNDAMENTALS_CYCLE_MS, GLOBAL_CYCLE_MS, INVESTOR_CYCLE_MS, METRICS_CYCLE_MS,
} from './freshness.ts'

const seconds = (name: string) => Number(config.match(new RegExp(`^${name} = (\\d+)`, 'm'))?.[1])

describe('freshness', () => {
  it('차트 주기 / chart cycles', () => {
    const table = config.match(/^CHART_TTL = \{([\s\S]*?)^\}/m)?.[1] ?? ''
    const ttl = Object.fromEntries([...table.matchAll(/"(\w+)": (\d+)/g)].map(([, period, value]) => [period, Number(value) * 1000]))
    expect(CHART_CYCLE_MS).toEqual(ttl)
  })

  it('재무·뉴스·투자자 주기 / fundamentals, news and investor cycles', () => {
    expect(FUNDAMENTALS_CYCLE_MS).toBe(seconds('FUNDAMENTALS_TTL') * 1000)
    expect(COMPANY_NEWS_CYCLE_MS).toBe(seconds('COMPANY_NEWS_TTL') * 1000)
    const period = stocks.match(/^INVESTOR_PERIOD = "(\w+)"/m)?.[1] as keyof typeof CHART_CYCLE_MS
    expect(INVESTOR_CYCLE_MS).toBe(CHART_CYCLE_MS[period])
  })

  it('지표·글로벌·캘린더 주기 / metrics, global and calendar cycles', () => {
    expect([METRICS_CYCLE_MS, GLOBAL_CYCLE_MS, CALENDAR_CYCLE_MS])
      .toEqual(['METRICS_TTL', 'GLOBAL_TTL', 'CALENDAR_TTL'].map((name) => seconds(name) * 1000))
  })
})
