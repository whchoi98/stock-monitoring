/**
 * 글로벌 시장 — 세계 지수, 환율, 금리, 원자재, 가상자산, ETF를 한 번의 조회로 보인다.
 * Global markets: world indices, currencies, yields, commodities, crypto and ETFs from a single request.
 */
import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { useGlobalMarkets } from '../api/queries.ts'
import type { AssetGroup, GlobalAsset } from '../api/types.ts'
import { AsOfBadge } from '../components/common/AsOfBadge.tsx'
import { DataNotice } from '../components/common/DataNotice.tsx'
import { PageHeading } from '../components/common/PageHeading.tsx'
import { Panel } from '../components/common/Panel.tsx'
import { PanelError } from '../components/common/PanelError.tsx'
import { Spinner } from '../components/common/Spinner.tsx'
import { AssetList } from '../components/global/AssetList.tsx'
import { YieldCurve } from '../components/global/YieldCurve.tsx'
import { GLOBAL_CYCLE_MS } from '../lib/freshness.ts'
import { ASSET_GROUPS, yieldSpread } from '../lib/globalMarkets.ts'

const REGIONS: AssetGroup[] = ['americas', 'asia', 'europe']

export default function GlobalMarkets() {
  const { data, asOf, error } = useGlobalMarkets()
  const client = useQueryClient()
  const retry = () => void client.invalidateQueries({ queryKey: ['global'] })
  const heading = (
    <PageHeading eyebrow="GLOBAL MARKETS" title="글로벌 시장" description="세계 지수, 환율, 금리, 원자재, 가상자산과 ETF를 한 화면에서 봅니다">
      <AsOfBadge asOf={asOf} cycleMs={GLOBAL_CYCLE_MS} />
    </PageHeading>
  )

  if (data === undefined) {
    return (
      <>
        {heading}
        <Panel eyebrow="GLOBAL" title="글로벌 시세">
          {error !== null ? <PanelError onRetry={retry} message="글로벌 시세를 불러오지 못했습니다" /> : <Spinner />}
        </Panel>
      </>
    )
  }

  const of = (group: AssetGroup) => data.filter((asset) => asset.group === group)
  return (
    <>
      {heading}
      <DataNotice error={error} onRetry={retry} />
      <div className="menu-stack">
        <Panel className="global-indices" eyebrow="INDICES" title="세계 지수">
          <div className="region-grid">
            {REGIONS.map((region) => (
              <section key={region}>
                <h3 className="group-title">{ASSET_GROUPS[region]}</h3>
                <AssetList assets={of(region)} />
              </section>
            ))}
          </div>
          <p className="panel-note">막대는 52주 최저가와 최고가 사이에서 지금 값이 있는 위치입니다.</p>
        </Panel>
        <div className="global-columns">
          <RatesPanel rates={of('rates')} />
          <GroupPanel eyebrow="FX" group="fx" assets={of('fx')} />
          <GroupPanel eyebrow="COMMODITIES" group="commodity" assets={of('commodity')} />
          <GroupPanel eyebrow="CRYPTO" group="crypto" assets={of('crypto')} note="24시간 거래되며 변동은 UTC 자정 가격과 비교합니다." />
          <GroupPanel eyebrow="US ETF" group="etf_us" assets={of('etf_us')} />
          <GroupPanel eyebrow="KR ETF" group="etf_kr" assets={of('etf_kr')} />
        </div>
      </div>
    </>
  )
}

function GroupPanel({ eyebrow, group, assets, note }: { eyebrow: string; group: AssetGroup; assets: GlobalAsset[]; note?: ReactNode }) {
  return (
    <Panel className={`global-${group}`} eyebrow={eyebrow} title={ASSET_GROUPS[group]}>
      {assets.length === 0 ? <p className="empty">받은 시세가 없습니다</p> : <AssetList assets={assets} />}
      {note !== undefined && <p className="panel-note">{note}</p>}
    </Panel>
  )
}

function RatesPanel({ rates }: { rates: GlobalAsset[] }) {
  const spread = yieldSpread(rates)
  return (
    <Panel className="global-rates" eyebrow="TREASURY YIELDS" title={ASSET_GROUPS.rates}>
      {rates.length === 0 ? <p className="empty">받은 시세가 없습니다</p> : (
        <>
          <YieldCurve rates={rates} />
          <AssetList assets={rates} />
        </>
      )}
      {spread !== null && (
        <p className="panel-note">
          10년과 13주의 금리차 <strong className="mono">{`${spread >= 0 ? '+' : ''}${spread.toFixed(3)}%p`}</strong>
          {spread < 0 && ' (장단기 금리 역전)'}
        </p>
      )}
    </Panel>
  )
}
