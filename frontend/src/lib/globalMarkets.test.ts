import { describe, expect, it } from 'vitest'

import config from '../../../backend/app/core/config.py?raw'
import type { GlobalAsset } from '../api/types.ts'
import { ASSET_GROUPS, assetChange, assetPosition, assetValue, yieldSpread } from './globalMarkets.ts'

function asset(changes: Partial<GlobalAsset>): GlobalAsset {
  return {
    symbol: 'X', name: 'X', group: 'americas', unit: '', value: 100, change: 1, change_pct: 1,
    week52_high: 200, week52_low: 50, ...changes,
  }
}

describe('표기 / formatting', () => {
  it.each([
    [{ unit: '', value: 7331.44 }, '7,331.44'],
    [{ unit: 'USD', value: 80.69 }, '$80.69'],
    [{ unit: 'USD', value: 1.0587612 }, '$1.0588'],
    [{ unit: 'KRW', value: 1329.59 }, '1,329.59원'],
    [{ unit: 'KRW', value: 79720, group: 'etf_kr' as const }, '79,720원'],
    [{ unit: '%', value: 5.4709997, group: 'rates' as const }, '5.471%'],
  ])('값에 단위를 붙인다 / shows the unit: %o', (changes, expected) => {
    expect(assetValue(asset(changes))).toBe(expected)
  })

  it('금리의 변동은 bp로, 나머지는 %로 쓴다 / yields move in basis points, the rest in percent', () => {
    expect(assetChange(asset({ group: 'rates', unit: '%', change: -0.022, change_pct: -0.51 }))).toBe('-2.2bp')
    expect(assetChange(asset({ change_pct: 0.5 }))).toBe('+0.50%')
  })

  it('범위를 모르면 위치도 없다 / no position without a range', () => {
    expect(assetPosition(asset({}))).toBeCloseTo(1 / 3)
    expect(assetPosition(asset({ week52_low: null }))).toBeNull()
  })
})

it('장단기 금리차는 10년에서 13주를 뺀 값이다 / the spread is ten years minus thirteen weeks', () => {
  const rates = [asset({ symbol: '^IRX', value: 4.303 }), asset({ symbol: '^TNX', value: 5.056 })]
  expect(yieldSpread(rates)).toBeCloseTo(0.753)
  expect(yieldSpread(rates.slice(0, 1))).toBeNull()
})

it('백엔드의 모든 묶음이 화면에 있다 / every backend group has a place on screen', () => {
  const block = config.match(/^GLOBAL_ASSETS[^=]*= \{([\s\S]*?)^\}/m)?.[1] ?? ''
  const groups = [...block.matchAll(/^ {4}"(\w+)": /gm)].map((match) => match[1])
  expect(groups.length).toBeGreaterThan(5)
  expect(Object.keys(ASSET_GROUPS).sort()).toEqual(groups.sort())
})
