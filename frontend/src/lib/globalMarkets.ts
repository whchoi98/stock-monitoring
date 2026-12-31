/**
 * 글로벌 자산의 묶음과 표기 — 값에는 단위를 붙이고, 금리의 변동은 bp(0.01%p)로 쓴다.
 * Groups and formatting for global assets: values carry their unit, and yields move in basis points.
 */
import type { AssetGroup, GlobalAsset } from '../api/types.ts'
import { formatPct } from './format.ts'

/** 백엔드 `config.GLOBAL_ASSETS`의 모든 묶음 (테스트가 비교) / Every backend group; a test compares them */
export const ASSET_GROUPS: Record<AssetGroup, string> = {
  americas: '미주',
  asia: '아시아',
  europe: '유럽',
  fx: '환율',
  rates: '미국 국채 금리',
  commodity: '원자재',
  crypto: '가상자산',
  etf_us: '미국 상장 ETF',
  etf_kr: '한국 상장 ETF',
}

function digits(value: number, count: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: count, maximumFractionDigits: count })
}

export function assetValue({ value, unit, group }: GlobalAsset): string {
  if (unit === '%') return `${digits(value, 3)}%`
  // 원화 ETF의 가격에는 소수점이 없다 / A won-priced ETF has no decimals
  if (unit === 'KRW') return `${digits(value, group === 'etf_kr' ? 0 : 2)}원`
  // 1달러 안팎의 값(유로, 리플)은 네 자리까지 보여야 움직임이 보인다 / Values near one dollar need four decimals to show a move
  if (unit === 'USD') return `$${digits(value, Math.abs(value) < 10 ? 4 : 2)}`
  return digits(value, 2)
}

export function assetChange({ change, change_pct, unit }: GlobalAsset): string {
  if (unit !== '%') return formatPct(change_pct)
  const points = change * 100
  return `${points >= 0 ? '+' : ''}${points.toFixed(1)}bp`
}

/** 52주 범위 안의 위치 0~1 / Position within the 52-week range */
export function assetPosition({ value, week52_high, week52_low }: GlobalAsset): number | null {
  if (week52_high === null || week52_low === null) return null
  const high = Math.max(week52_high, value)
  const low = Math.min(week52_low, value)
  return high > low ? (value - low) / (high - low) : null
}

/** 10년물에서 13주물을 뺀 금리차(%p). 음수면 역전이다 / Ten-year minus thirteen-week yield in points; negative means inverted */
export function yieldSpread(rates: readonly GlobalAsset[]): number | null {
  const long = rates.find((rate) => rate.symbol === '^TNX')
  const short = rates.find((rate) => rate.symbol === '^IRX')
  return long === undefined || short === undefined ? null : long.value - short.value
}
