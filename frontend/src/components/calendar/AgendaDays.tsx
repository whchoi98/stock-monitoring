/** 날짜별 일정 — 왼쪽에 날짜, 오른쪽에 경제지표와 실적 발표 / The agenda: the date on the left, releases and earnings on the right */
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { type AgendaDay, dayLabel, type EarningsItem, formatReading, relativeDay } from '../../lib/calendar.ts'
import { formatClock } from '../../lib/clock.ts'
import { COUNTRY_LABEL } from '../../lib/labels.ts'
import { MARKET_LABEL } from '../../lib/markets.ts'

/** 실적이 몰리는 날에 먼저 보일 종목 수 (시가총액 순) / Stocks shown first on a busy earnings day, largest first */
const EARNINGS_SHOWN = 12

export function AgendaDays({ days, now }: { days: readonly AgendaDay[]; now: number }) {
  return days.map(({ day, events, earnings }) => (
    <section key={day} className="agenda-day">
      <header>
        <h3>{dayLabel(day)}</h3>
        <span>{relativeDay(day, now)}</span>
      </header>
      <div className="agenda-items">
        {events.length > 0 && (
          <ul className="event-list">
            {events.map((event) => (
              <li key={`${event.country}-${event.name}-${event.at}`} className="event-row">
                {/* 날짜가 확정되지 않은 일정의 시각은 의미가 없다 / A time means nothing while the date is unsettled */}
                <span className="event-time">{event.unconfirmed ? '예상' : <span className="mono">{formatClock(event.at)}</span>}</span>
                <span className="event-country">{COUNTRY_LABEL[event.country]}</span>
                <span className="event-name" title={event.name}>{event.name_ko ?? event.name}</span>
                {event.previous !== null && <span className="event-previous">이전 <span className="mono">{formatReading(event.previous, event.unit)}</span></span>}
              </li>
            ))}
          </ul>
        )}
        {earnings.length > 0 && <Earnings items={earnings} />}
      </div>
    </section>
  ))
}

function Earnings({ items }: { items: readonly EarningsItem[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? items : items.slice(0, EARNINGS_SHOWN)
  return (
    <div className="earnings">
      <span className="earnings-title">실적 발표 {items.length}종목</span>
      <ul className="earnings-list">
        {shown.map((item) => (
          <li key={item.symbol}>
            <Link className="earning" to={`/stocks/${encodeURIComponent(item.symbol)}`} title={`${item.symbol} ${MARKET_LABEL[item.market]}`}>
              {item.name}
              {item.estimated && <span className="estimate">예상</span>}
            </Link>
          </li>
        ))}
        {items.length > shown.length && (
          <li><button type="button" className="btn btn-ghost" onClick={() => setAll(true)}>{items.length - shown.length}종목 더 보기</button></li>
        )}
      </ul>
    </div>
  )
}
