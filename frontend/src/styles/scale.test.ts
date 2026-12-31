/**
 * 글자 크기와 간격의 기준 — 값이 다시 제각각이 되지 않게 CSS 원문을 검사한다.
 * The type and spacing scales, checked against the stylesheet source so values cannot drift apart again.
 */
import { describe, expect, it } from 'vitest'

import globalCss from './global.css?raw'
import menusCss from './menus.css?raw'
import tokensCss from './tokens.css?raw'
import workspaceCss from './workspace.css?raw'

const css = [tokensCss, globalCss, workspaceCss, menusCss].join('\n').replace(/\/\*[\s\S]*?\*\//g, '')

function declarations(property: string): string[] {
  return [...css.matchAll(new RegExp(`(?:^|[\\s;{])(?:${property})\\s*:\\s*([^;}]+)`, 'g'))].map((match) => match[1].trim())
}

describe('CSS 기준 / CSS scales', () => {
  it('글자 크기는 토큰만 쓴다 / font sizes come from the tokens only', () => {
    const sizes = declarations('font-size')
    expect(sizes.length).toBeGreaterThan(50)
    // em은 부모에 비례하는 값, 0은 글자를 숨기는 테마 버튼 / em scales with its parent; 0 is the icon-only theme button
    expect(sizes.filter((size) => !/^(var\(--fs-[a-z0-9]+\)|0|inherit|[\d.]+em)$/.test(size))).toEqual([])
  })

  it('쓰는 크기 토큰은 모두 정의되어 있고 11px보다 작지 않다 / every size token exists and none is below 11px', () => {
    const defined = new Map([...tokensCss.matchAll(/--(fs-[a-z0-9]+):\s*(\d+)px/g)].map((match) => [match[1], Number(match[2])]))
    const used = new Set([...css.matchAll(/var\(--(fs-[a-z0-9]+)\)/g)].map((match) => match[1]))
    expect([...used].filter((name) => !defined.has(name))).toEqual([])
    expect(Math.min(...defined.values())).toBe(11)
  })

  it('여백과 간격은 4px 단위다 / padding, margin and gap sit on the 4px grid', () => {
    const spacing = declarations('(?:padding|margin)(?:-(?:top|right|bottom|left))?|(?:row-|column-)?gap')
    expect(spacing.length).toBeGreaterThan(100)
    // 1px은 셀 사이 선, 2px은 작은 컨트롤 안의 미세 조정 / 1px draws the rule between cells; 2px nudges inside small controls
    const offGrid = spacing.filter((value) =>
      [...value.matchAll(/(-?[\d.]+)px/g)].some(([, px]) => ![1, 2].includes(Math.abs(Number(px))) && Number(px) % 4 !== 0),
    )
    expect(offGrid).toEqual([])
  })

  it('숫자용 글꼴 목록에 한글 글꼴이 있다 / the mono stack names a Korean face', () => {
    expect(tokensCss).toMatch(/--font-mono:[^;]*Pretendard/)
  })
})
