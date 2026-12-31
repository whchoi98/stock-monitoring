/** 테마의 종목과 이름이 백엔드 목록과 같은지 — 코드를 잘못 적거나 종목이 목록에서 빠지면 실패한다 / Theme stocks match the backend catalog; a mistyped or removed symbol fails here */
import { describe, expect, it } from 'vitest'

import config from '../../../backend/app/core/config.py?raw'
import { MAX_COMPARE } from './compare.ts'
import { COMPARE_THEMES, themeGroupFor, themeMarket, THEME_GROUPS, themeStocks } from './compareThemes.ts'

const block = (name: string, end: string) => config.split(`\n${name} = `)[1].split(`\n${end}`)[0]
const entries = (name: string) => new Map([...block(name, '}').matchAll(/"([^"]+)": "([^"]+)"/g)].map(([, key, value]) => [key, value]))
const kosdaq = new Set([...block('_KOSDAQ_CODES', '}').matchAll(/"([0-9A-Z]{6})"/g)].map(([, code]) => code))
/** 심볼 → 백엔드의 한글명 후보 / Symbol to the backend's Korean display name */
const catalog = new Map([
  ...entries('US_STOCK_NAMES_KO'),
  ...[...entries('_KR_STOCK_NAMES_KO_RAW')].map(([code, name]) => [`${code}.${kosdaq.has(code) ? 'KQ' : 'KS'}`, name] as const),
])

describe('compareThemes', () => {
  it('백엔드 목록을 읽는다 / reads the backend catalog', () => expect(catalog.size).toBe(400))

  it.each(COMPARE_THEMES.map((theme) => [theme.label, theme] as const))('%s: 목록에 있는 종목 3~5개 / three to five listed stocks', (_label, theme) => {
    expect(theme.symbols.length).toBeGreaterThanOrEqual(3)
    expect(theme.symbols.length).toBeLessThanOrEqual(MAX_COMPARE)
    expect(new Set(theme.symbols).size).toBe(theme.symbols.length)
    // 표시 이름은 백엔드 이름의 앞부분이다. 다른 회사의 코드를 적으면 여기서 걸린다 / A mistyped code fails here
    for (const { symbol, name } of themeStocks(theme)) expect(catalog.get(symbol), symbol).toMatch(new RegExp(`^${name.replace(/[.&]/g, '\\$&')}`))
  })

  it('이름과 종목 구성이 겹치지 않는다 / no theme repeats another', () => {
    expect(new Set(COMPARE_THEMES.map((theme) => theme.label)).size).toBe(COMPARE_THEMES.length)
    expect(new Set(COMPARE_THEMES.map((theme) => [...theme.symbols].sort().join())).size).toBe(COMPARE_THEMES.length)
  })

  it('모든 묶음에 테마가 있고 모르는 묶음은 전체로 읽는다 / every group has themes; an unknown group reads as all', () => {
    for (const group of THEME_GROUPS) expect(COMPARE_THEMES.filter((theme) => theme.group === group.key).length, group.key).toBeGreaterThan(2)
    expect(themeGroupFor('finance')?.label).toBe('금융')
    expect(themeGroupFor('nope')).toBeNull()
    expect(themeGroupFor(null)).toBeNull()
  })

  it('시장을 종목에서 정한다 / derives the market from its stocks', () => {
    const market = (label: string) => themeMarket(COMPARE_THEMES.find((theme) => theme.label === label)!)
    expect([market('미국 대형 기술주'), market('삼성그룹'), market('미국과 한국 반도체')]).toEqual(['미국', '한국', '미국과 한국'])
  })
})
