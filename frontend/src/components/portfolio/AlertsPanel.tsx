/** 모든 종목의 가격 알림 — 만들기는 종목 화면이 맡고 여기서는 모아 보고 지운다 / Every price alert; created on the stock screen, reviewed and removed here */
import type { Quote } from '../../api/types.ts'
import { type PriceAlert, removeAlert } from '../../lib/alertsStore.ts'
import { formatDayClock } from '../../lib/clock.ts'
import { formatPct, formatPrice } from '../../lib/format.ts'
import { Panel } from '../common/Panel.tsx'

function state(alert: PriceAlert, quote: Quote | undefined, now: number): string {
  if (alert.triggeredAt !== undefined) {
    const at = formatDayClock(new Date(alert.triggeredAt).toISOString(), now)
    return at === null ? '알림 완료' : `알림 완료 ${[at.date, at.clock].filter(Boolean).join(' ')}`
  }
  return quote === undefined ? '대기' : `현재가에서 ${formatPct((alert.price / quote.price - 1) * 100)}`
}

export function AlertsPanel({ alerts, quotes }: { alerts: readonly PriceAlert[]; quotes: readonly Quote[] }) {
  const bySymbol = new Map(quotes.map((quote) => [quote.symbol, quote]))
  const now = Date.now()
  return (
    <Panel eyebrow="PRICE ALERTS" title="가격 알림">
      {alerts.length === 0 ? (
        <p className="empty">등록한 알림이 없습니다. 종목 화면의 ‘알림’에서 목표가를 정하면 여기에 모입니다.</p>
      ) : (
        <ul className="alerts">
          {alerts.map((alert) => {
            const quote = bySymbol.get(alert.symbol)
            const name = quote?.name_ko?.trim() || quote?.name || alert.symbol
            const target = quote === undefined ? String(alert.price) : formatPrice(alert.price, quote.currency)
            return (
              <li key={alert.id}>
                <span className="alerts-name">{name}</span>
                <span><span className="mono">{target}</span> {alert.direction === 'above' ? '이상' : '이하'}</span>
                <span className="alerts-state">{state(alert, quote, now)}</span>
                <button type="button" className="toast-close" aria-label={`${name} ${target} 알림 삭제`} onClick={() => removeAlert(alert.id)}>×</button>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
