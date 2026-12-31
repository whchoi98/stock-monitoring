/**
 * 시세보다 느린 데이터의 갱신 주기 — 서버가 시세보다 길게 캐시하는 값들이다. 주기 안의 데이터는 정상이므로 기준 시각을
 * 따로 알리지 않는다(`AsOfBadge`의 `cycleMs`). 값은 `backend/app/core/config.py`의 TTL과 같아야 하며 테스트가 비교한다.
 * Refresh cycles of the data the server caches longer than quotes. Within its cycle data is
 * normal and needs no as-of badge (`AsOfBadge`'s `cycleMs`). They mirror the TTLs in `backend/app/core/config.py`; a test compares them.
 */
import type { ChartPeriod } from '../api/types.ts'

const SECOND_MS = 1000

export const CHART_CYCLE_MS: Record<ChartPeriod, number> = {
  '1w': 600 * SECOND_MS,
  '1m': 3600 * SECOND_MS,
  '3m': 21600 * SECOND_MS,
  '6m': 21600 * SECOND_MS,
  '1y': 86400 * SECOND_MS,
  '5y': 86400 * SECOND_MS,
}

/** 투자자 동향은 1개월 차트에서 계산한다 / Investor flows are derived from the one-month chart */
export const INVESTOR_CYCLE_MS = CHART_CYCLE_MS['1m']

export const FUNDAMENTALS_CYCLE_MS = 43200 * SECOND_MS

export const COMPANY_NEWS_CYCLE_MS = 1800 * SECOND_MS

/** 종목 지표, 글로벌 자산, 경제지표 일정 / Stock metrics, global assets and the economic calendar */
export const METRICS_CYCLE_MS = 600 * SECOND_MS
export const GLOBAL_CYCLE_MS = 120 * SECOND_MS
export const CALENDAR_CYCLE_MS = 3600 * SECOND_MS
