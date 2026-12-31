/**
 * 자산 목록 — 이름, 값, 변동, 52주 위치. 묶음 전체가 범위를 모르면(미국 국채) 위치 칸을 만들지 않는다.
 * An asset list: name, value, change and 52-week position. A group with no known range (US Treasuries) has no position column.
 */
import type { GlobalAsset } from '../../api/types.ts'
import { changeClass } from '../../lib/format.ts'
import { assetChange, assetPosition, assetValue } from '../../lib/globalMarkets.ts'
import { RangeBar } from '../common/RangeBar.tsx'

export function AssetList({ assets }: { assets: readonly GlobalAsset[] }) {
  const ranged = assets.some((asset) => assetPosition(asset) !== null)
  return (
    <ul className={ranged ? 'asset-list' : 'asset-list asset-list-plain'}>
      {assets.map((asset) => (
        <li key={asset.symbol} className="asset-row">
          <span className="asset-name" title={asset.symbol}>{asset.name}</span>
          {ranged && <RangeBar position={assetPosition(asset)} />}
          <span className="asset-value mono">{assetValue(asset)}</span>
          <span className={`asset-change ${changeClass(asset.change)}`}>{assetChange(asset)}</span>
        </li>
      ))}
    </ul>
  )
}
