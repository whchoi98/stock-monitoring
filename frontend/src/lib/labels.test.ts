import { describe, expect, it } from 'vitest'

import market from '../../e2e/fixtures/market.json?raw'
import { indicatorLabel, sectorLabel } from './labels.ts'

interface Snapshot {
  us: { data: { sector: string }[] }
  kr: { data: { sector: string }[] }
  overview: { data: { indicators: { symbol: string; name: string }[] } }
}

// 200종목과 지표 전체를 담은 스냅샷 — 새 업종이 이름 없이 들어오면 여기서 드러난다
// A snapshot with all 200 stocks and every indicator, so a new sector without a label shows up here
const snapshot = JSON.parse(market) as Snapshot
const HANGUL = /[가-힣]/

describe('sectorLabel', () => {
  it('목록의 모든 업종에 한국어 이름이 있다 / every listed sector has a Korean name', () => {
    const sectors = new Set([...snapshot.us.data, ...snapshot.kr.data].map((quote) => quote.sector))
    expect([...sectors].filter((sector) => !HANGUL.test(sectorLabel(sector)))).toEqual([])
    expect(sectorLabel('Semiconductor')).toBe('반도체')
  })

  it('모르는 업종은 원래 이름을 보인다 / an unknown sector keeps its own name', () => {
    expect(sectorLabel('Quantum')).toBe('Quantum')
    expect(sectorLabel('기타')).toBe('기타')
  })
})

describe('indicatorLabel', () => {
  it('모든 지표에 한국어 이름이 있다 / every indicator has a Korean name', () => {
    expect(snapshot.overview.data.indicators.filter((row) => !HANGUL.test(indicatorLabel(row)))).toEqual([])
    expect(indicatorLabel({ symbol: 'HG=F', name: 'Copper' })).toBe('구리')
  })

  it('모르는 심볼은 원래 이름을 보인다 / an unknown symbol keeps its own name', () => {
    expect(indicatorLabel({ symbol: 'ZW=F', name: 'Wheat' })).toBe('Wheat')
  })
})
