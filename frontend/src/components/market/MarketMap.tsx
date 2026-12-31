/**
 * 시장 지도 — 한 시장의 종목을 시가총액 면적과 등락률 색으로 한 화면에 놓는다. 업종별로 묶는다.
 * The market map: one market's symbols on one screen, sized by market cap, coloured by the day's move, grouped by sector.
 *
 * 시세 표와 같은 쿼리(`['quotes', market]`)를 읽으므로 추가 요청이 없다. 같은 값이 바로 아래 시세 표에 글자로 있으므로,
 * 타일은 마우스와 터치용이고 키보드 순서에서는 뺀다 (표까지 가는 길에 Tab 100번을 만들지 않는다).
 * It reads the table's own query (`['quotes', market]`), so no extra request goes out. The table right below carries the
 * same values as text, so tiles serve pointer and touch and stay out of the tab order (no 100 stops on the way to it).
 */
import { useQueryClient } from '@tanstack/react-query'
import { type CSSProperties, useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { useQuotes } from '../../api/queries.ts'
import type { Market, Quote } from '../../api/types.ts'
import { changeClass, formatMarketCap, formatPct, formatPrice } from '../../lib/format.ts'
import { sectorLabel } from '../../lib/labels.ts'
import { HEAT_CAP_PCT, heatPercent, layoutMarketMap, type Rect } from '../../lib/marketMap.ts'
import { MARKET_LABEL } from '../../lib/markets.ts'
import { AsOfBadge } from '../common/AsOfBadge.tsx'
import { DataNotice } from '../common/DataNotice.tsx'
import { Panel } from '../common/Panel.tsx'
import { PanelError } from '../common/PanelError.tsx'
import { Spinner } from '../common/Spinner.tsx'

export interface MarketMapProps {
  /** 표시할 시장 — 탭 상태는 시장 화면이 소유한다 / The market to show; the market screen owns the tab state */
  market: Market
}

/** 실제 크기를 재기 전의 배치 기준(px) / The layout size used until the real one is measured */
const INITIAL_SIZE = { width: 1000, height: 360 }

const nameOf = (quote: Quote) => quote.name_ko?.trim() || quote.name
const place = ({ x, y, width, height }: Rect): CSSProperties => ({ left: x, top: y, width, height })

export function MarketMap({ market }: MarketMapProps) {
  const { data, asOf, isLoading, error } = useQuotes(market)
  const queryClient = useQueryClient()
  const [size, setSize] = useState(INITIAL_SIZE)
  const [active, setActive] = useState<string | null>(null)

  // 화면 폭이 바뀌면 다시 배치한다 — 늘이기만 하면 좁은 화면에서 타일이 띠가 된다 / Re-lay out on resize; stretching alone turns tiles into strips
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (node === null || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width > 0 && height > 0) setSize({ width, height })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const { groups, missing } = useMemo(() => layoutMarketMap(data ?? [], size.width, size.height), [data, size])

  const retry = () => {
    void queryClient.invalidateQueries({ queryKey: ['quotes', market] })
  }

  const picked = data?.find((quote) => quote.symbol === active)

  return (
    <Panel id="market-map" eyebrow="MARKET MAP" title={`시장 지도 · ${MARKET_LABEL[market]}`} action={<AsOfBadge asOf={asOf} />}>
      <DataNotice error={data === undefined ? null : error} onRetry={retry} />
      {error !== null && data === undefined ? (
        <PanelError onRetry={retry} message="시장 지도를 불러오지 못했습니다" />
      ) : isLoading ? (
        <Spinner />
      ) : groups.length === 0 ? (
        <p className="empty">시가총액 데이터가 없습니다</p>
      ) : (
        <>
          <div className="map" ref={measure} onPointerLeave={() => setActive(null)}>
            {groups.map((group) => (
              <div key={group.sector} role="group" aria-label={sectorLabel(group.sector)}>
                {group.labelled && (
                  <span className="map-sector" aria-hidden="true" style={{ left: group.rect.x, top: group.rect.y, width: group.rect.width }}>
                    {sectorLabel(group.sector)}
                  </span>
                )}
                {group.tiles.map(({ item: quote, rect }) => (
                  <Link
                    key={quote.symbol}
                    className={`map-tile ${changeClass(quote.change_pct)}`}
                    to={`/stocks/${encodeURIComponent(quote.symbol)}`}
                    tabIndex={-1}
                    aria-label={`${nameOf(quote)} ${formatPct(quote.change_pct)}, 시가총액 ${formatMarketCap(quote.market_cap, quote.currency)}`}
                    style={{ ...place(rect), '--heat': `${heatPercent(quote.change_pct).toFixed(1)}%` } as CSSProperties}
                    data-size={rect.width >= 130 && rect.height >= 76 ? 'large' : undefined}
                    onPointerEnter={() => setActive(quote.symbol)}
                  >
                    {rect.width >= 42 && rect.height >= 20 && <span className="map-name">{nameOf(quote)}</span>}
                    {rect.width >= 48 && rect.height >= 36 && <span className="map-pct">{formatPct(quote.change_pct)}</span>}
                  </Link>
                ))}
              </div>
            ))}
          </div>
          <div className="map-foot">
            {picked === undefined ? (
              <p className="map-readout">면적은 시가총액, 색은 등락률입니다{missing > 0 && ` · 시가총액이 없는 ${missing}종목 제외`}</p>
            ) : (
              <p className="map-readout">
                <strong>{nameOf(picked)}</strong>
                <span className={`mono ${changeClass(picked.change_pct)}`}>{formatPct(picked.change_pct)}</span>
                <span className="mono">{formatPrice(picked.price, picked.currency)}</span>
                <span>시총 {formatMarketCap(picked.market_cap, picked.currency)}</span>
                <span>{sectorLabel(picked.sector)}</span>
              </p>
            )}
            <span className="map-scale" role="img" aria-label={`색 범례: ${HEAT_CAP_PCT}% 이상 하락은 진한 파랑, 보합은 회색, ${HEAT_CAP_PCT}% 이상 상승은 진한 빨강`}>
              <span>-{HEAT_CAP_PCT}%</span>
              <span className="map-scale-bar" />
              <span>+{HEAT_CAP_PCT}%</span>
            </span>
          </div>
        </>
      )}
    </Panel>
  )
}
