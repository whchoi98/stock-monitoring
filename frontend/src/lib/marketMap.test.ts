import { describe, expect, it } from 'vitest'

import type { Quote } from '../api/types.ts'
import { heatPercent, layoutMarketMap, OTHER_SECTOR, type Rect, squarify } from './marketMap.ts'

const AREA: Rect = { x: 0, y: 0, width: 600, height: 400 }
const areaOf = (rect: Rect) => rect.width * rect.height

function quote(symbol: string, sector: string, market_cap: number | null, change_pct = 0): Quote {
  return { symbol, name: symbol, price: 1, change: 0, change_pct, volume: 0, market: 'us', currency: 'USD', sector, market_cap }
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return w > 0 && h > 0 ? w * h : 0
}

describe('squarify', () => {
  it('면적이 값에 비례하고 영역을 겹침 없이 채운다 / areas are proportional and tile the box without overlap', () => {
    const values = [6, 6, 4, 3, 2, 2, 1]
    const tiles = squarify(values, (v) => v, AREA)

    for (const { item, rect } of tiles) expect(areaOf(rect)).toBeCloseTo((item / 24) * areaOf(AREA), 6)
    for (const [i, a] of tiles.entries()) {
      expect(a.rect.x + a.rect.width).toBeLessThanOrEqual(AREA.width + 1e-6)
      expect(a.rect.y + a.rect.height).toBeLessThanOrEqual(AREA.height + 1e-6)
      for (const b of tiles.slice(i + 1)) expect(overlap(a.rect, b.rect)).toBeLessThan(1e-6)
    }
  })

  it('타일이 띠처럼 얇아지지 않는다 / tiles stay close to square', () => {
    const tiles = squarify([6, 6, 4, 3, 2, 2, 1], (v) => v, AREA)
    const ratios = tiles.map(({ rect }) => Math.max(rect.width / rect.height, rect.height / rect.width))
    expect(Math.max(...ratios)).toBeLessThan(3)
  })

  it('0 이하 값과 빈 입력, 빈 영역은 타일을 만들지 않는다 / non-positive values, no input and no area give no tiles', () => {
    expect(squarify([3, 0, -1], (v) => v, AREA).map((t) => t.item)).toEqual([3])
    expect(squarify([], (v: number) => v, AREA)).toEqual([])
    expect(squarify([1], (v) => v, { ...AREA, width: 0 })).toEqual([])
  })
})

describe('layoutMarketMap', () => {
  it('업종별로 묶고 큰 업종부터 놓는다 / groups by sector, largest first', () => {
    const { groups } = layoutMarketMap([quote('A', 'Tech', 50), quote('B', 'Bank', 30), quote('C', 'Tech', 20)], 600, 400)
    expect(groups.map((g) => [g.sector, g.tiles.map((t) => t.item.symbol)])).toEqual([['Tech', ['A', 'C']], ['Bank', ['B']]])
  })

  it('비중 2% 미만 업종은 기타 하나로 묶는다 / sectors under 2% fold into one group', () => {
    const quotes = [quote('A', 'Tech', 960), quote('B', 'Bank', 25), quote('C', 'Steel', 10), quote('D', 'Game', 5)]
    const { groups } = layoutMarketMap(quotes, 600, 400)
    expect(groups.map((g) => g.sector)).toEqual(['Tech', 'Bank', OTHER_SECTOR])
    expect(groups[2].tiles.map((t) => t.item.symbol)).toEqual(['C', 'D'])
  })

  it('작은 업종이 하나뿐이면 제 이름을 유지한다 / a lone small sector keeps its own name', () => {
    const { groups } = layoutMarketMap([quote('A', 'Tech', 990), quote('B', 'Steel', 10)], 600, 400)
    expect(groups.map((g) => g.sector)).toEqual(['Tech', 'Steel'])
  })

  it('시가총액이 없는 종목은 빼고 개수를 알린다 / symbols without a cap are left out and counted', () => {
    const { groups, missing } = layoutMarketMap([quote('A', 'Tech', 10), quote('B', 'Tech', null), quote('C', 'Tech', 0)], 600, 400)
    expect(groups.flatMap((g) => g.tiles).map((t) => t.item.symbol)).toEqual(['A'])
    expect(missing).toBe(2)
  })
})

describe('heatPercent', () => {
  it('등락폭에 비례하고 ±3%에서 멈춘다 / proportional to the move and capped at ±3%', () => {
    expect(heatPercent(0)).toBe(0)
    expect(heatPercent(-1.5)).toBe(30)
    expect(heatPercent(3)).toBe(60)
    expect(heatPercent(-29.9)).toBe(60)
  })
})
