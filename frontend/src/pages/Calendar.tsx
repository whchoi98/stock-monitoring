/**
 * 캘린더 — 실적 발표 예정일과 미국, 한국 경제지표 일정을 한국 날짜로 묶는다.
 * The calendar: upcoming earnings and US/KR economic releases, grouped by the date in Seoul.
 *
 * 두 자료는 서로 독립이다. 한쪽이 실패해도 다른 쪽은 그대로 보인다.
 * The two sources are independent, so one failing leaves the other on screen.
 */
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import { useEconomicCalendar, useMetrics, useQuotes } from '../api/queries.ts'
import { AgendaDays } from '../components/calendar/AgendaDays.tsx'
import { ResultsTable } from '../components/calendar/ResultsTable.tsx'
import { AsOfBadge } from '../components/common/AsOfBadge.tsx'
import { DataNotice } from '../components/common/DataNotice.tsx'
import { PageHeading } from '../components/common/PageHeading.tsx'
import { Panel } from '../components/common/Panel.tsx'
import { PanelError } from '../components/common/PanelError.tsx'
import { Segmented } from '../components/common/Segmented.tsx'
import { Spinner } from '../components/common/Spinner.tsx'
import { agenda, earningsOf, recentResults } from '../lib/calendar.ts'
import { CALENDAR_CYCLE_MS } from '../lib/freshness.ts'
import { useWatchlist } from '../lib/watchlistStore.ts'

type Kind = 'all' | 'economy' | 'earnings'
type Country = 'all' | 'US' | 'KR'
type Range = '7' | '21' | '400'

const KINDS: { value: Kind; label: string }[] = [
  { value: 'all', label: '전체' }, { value: 'earnings', label: '실적' }, { value: 'economy', label: '경제지표' },
]
const COUNTRIES: { value: Country; label: string }[] = [
  { value: 'all', label: '모든 국가' }, { value: 'US', label: '미국' }, { value: 'KR', label: '한국' },
]
const RANGES: { value: Range; label: string }[] = [
  { value: '7', label: '1주' }, { value: '21', label: '3주' }, { value: '400', label: '전체 기간' },
]

export default function Calendar() {
  const economy = useEconomicCalendar()
  const usQuotes = useQuotes('us')
  const krQuotes = useQuotes('kr')
  const usMetrics = useMetrics('us')
  const krMetrics = useMetrics('kr')
  const client = useQueryClient()
  const { symbols: watched } = useWatchlist()
  const [kind, setKind] = useState<Kind>('all')
  const [country, setCountry] = useState<Country>('all')
  const [range, setRange] = useState<Range>('21')
  const [majorOnly, setMajorOnly] = useState(true)
  const [watchedOnly, setWatchedOnly] = useState(false)
  // 화면을 연 날을 기준으로 삼는다 / The day the screen was opened is the reference
  const [now] = useState(() => Date.now())

  const events = useMemo(
    () => (economy.data ?? []).filter((event) => (country === 'all' || event.country === country) && (!majorOnly || event.major)),
    [economy.data, country, majorOnly],
  )
  const earnings = useMemo(
    () => [...earningsOf(usQuotes.data ?? [], usMetrics.data ?? [], now), ...earningsOf(krQuotes.data ?? [], krMetrics.data ?? [], now)]
      .filter((item) => (country === 'all' || item.market === country.toLowerCase()) && (!watchedOnly || watched.includes(item.symbol))),
    [usQuotes.data, usMetrics.data, krQuotes.data, krMetrics.data, now, country, watchedOnly, watched],
  )
  const days = useMemo(
    () => agenda(kind === 'earnings' ? [] : events, kind === 'economy' ? [] : earnings, now, Number(range)),
    [kind, events, earnings, now, range],
  )
  const results = useMemo(() => recentResults(events), [events])

  const stocks = [usQuotes, usMetrics, krQuotes, krMetrics]
  const earningsFailed = kind !== 'economy' && stocks.some((query) => query.error !== null && query.data === undefined)
  const economyFailed = kind !== 'earnings' && economy.error !== null && economy.data === undefined
  const loading = economy.isLoading || stocks.some((query) => query.isLoading)
  const retryEconomy = () => void client.invalidateQueries({ queryKey: ['economic-calendar'] })
  const retryEarnings = () => {
    void client.invalidateQueries({ queryKey: ['metrics'] })
    void client.invalidateQueries({ queryKey: ['quotes'] })
  }

  return (
    <>
      <PageHeading eyebrow="EVENT CALENDAR" title="캘린더" description="실적 발표 예정일과 경제지표 일정. 날짜와 시각은 한국 기준입니다" />
      <div className="calendar-grid">
        <Panel eyebrow="SCHEDULE" title="앞으로의 일정" action={<AsOfBadge asOf={economy.asOf} cycleMs={CALENDAR_CYCLE_MS} />} flush>
          <div className="filter-bar">
            <Segmented label="일정 종류" options={KINDS} value={kind} onChange={setKind} />
            <Segmented label="국가" options={COUNTRIES} value={country} onChange={setCountry} />
            <Segmented label="기간" options={RANGES} value={range} onChange={setRange} />
            {kind !== 'earnings' && (
              <label className="check"><input type="checkbox" checked={majorOnly} onChange={(event) => setMajorOnly(event.target.checked)} />주요 지표만</label>
            )}
            {kind !== 'economy' && (
              <label className="check"><input type="checkbox" checked={watchedOnly} onChange={(event) => setWatchedOnly(event.target.checked)} />관심 종목만</label>
            )}
          </div>
          {economyFailed && <PanelError onRetry={retryEconomy} message="경제지표 일정을 불러오지 못했습니다" />}
          {earningsFailed && <PanelError onRetry={retryEarnings} message="실적 발표 일정을 불러오지 못했습니다" />}
          {economy.data !== undefined && <DataNotice error={economy.error} onRetry={retryEconomy} />}
          {days.length > 0 ? (
            <AgendaDays days={days} now={now} />
          ) : loading ? (
            <div className="panel-pad"><Spinner /></div>
          ) : !economyFailed && !earningsFailed && (
            <div className="empty panel-pad quote-empty">
              <p>조건에 맞는 일정이 없습니다</p>
              <p>{watchedOnly && watched.length === 0 ? '종목 이름 옆의 ☆를 눌러 관심 종목을 먼저 추가하세요.' : '기간을 늘리거나 조건을 바꿔 보세요.'}</p>
            </div>
          )}
          <p className="panel-note agenda-note">
            경제지표는 3주 뒤까지 제공됩니다. ‘예상’은 확정되지 않은 날짜입니다.
          </p>
        </Panel>
        <Panel eyebrow="RECENT RELEASES" title="최근 발표 결과" flush>
          {results.length > 0 ? (
            <ResultsTable events={results} now={now} />
          ) : economy.isLoading ? (
            <div className="panel-pad"><Spinner /></div>
          ) : economy.data === undefined ? (
            <PanelError onRetry={retryEconomy} message="경제지표 일정을 불러오지 못했습니다" />
          ) : (
            <p className="empty panel-pad">최근 일주일 동안 발표된 지표가 없습니다</p>
          )}
        </Panel>
      </div>
    </>
  )
}
