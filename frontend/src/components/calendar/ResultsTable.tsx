/** 최근 발표 결과 — 실제값과 이전값을 비교한다 / Recent releases, actual against previous */
import type { EconomicEvent } from '../../api/types.ts'
import { formatReading } from '../../lib/calendar.ts'
import { formatDayClock } from '../../lib/clock.ts'
import { COUNTRY_LABEL } from '../../lib/labels.ts'

export function ResultsTable({ events, now }: { events: readonly EconomicEvent[]; now: number }) {
  // 예상치는 데이터 공급처가 비워 두는 경우가 많아 값이 있을 때만 열을 만든다 / The source rarely fills the consensus, so its column appears only with data
  const consensus = events.some((event) => event.expected !== null)
  return (
    <div className="table-scroll results-scroll">
      <table className="data-table">
        <caption className="sr-only">최근 발표된 경제지표</caption>
        <thead>
          <tr>
            <th scope="col" className="cell-pin">지표</th>
            <th scope="col">국가</th>
            <th scope="col">발표일</th>
            <th scope="col" className="cell-number">실제</th>
            {consensus && <th scope="col" className="cell-number">예상</th>}
            <th scope="col" className="cell-number">이전</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const at = formatDayClock(event.at, now)
            return (
              <tr key={`${event.country}-${event.name}-${event.at}`}>
                <th scope="row" className="cell-pin" title={event.name}>{event.name_ko ?? event.name}</th>
                <td>{COUNTRY_LABEL[event.country]}</td>
                <td className="mono">{at?.date ?? '오늘'}</td>
                <td className="cell-number cell-strong">{formatReading(event.actual, event.unit)}</td>
                {consensus && <td className="cell-number">{formatReading(event.expected, event.unit)}</td>}
                <td className="cell-number">{formatReading(event.previous, event.unit)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
