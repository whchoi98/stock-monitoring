import { describe, expect, it } from 'vitest'

import { canonicalSymbol } from './symbols.ts'

describe('canonicalSymbol', () => {
  it.each([
    ['259960.kq', '259960.KS'],
    [' 326030.KQ ', '326030.KS'],
    ['323410.kQ', '323410.KS'],
    ['\t361610.Kq\n', '361610.KS'],
    [' 352820.kq ', '352820.KS'],
  ])('알려진 별칭 %s의 대소문자·공백을 허용한다 / resolves known aliases regardless of case or surrounding whitespace', (input, canonical) => {
    expect(canonicalSymbol(input)).toBe(canonical)
  })

  it.each([
    '247540.kq', ' 247540.kq ', '999999.kq', '259960.ks', ' 259960.KS ',
    ' aapl ', 'Future.Xy', '__proto__', '',
  ])('목록 밖 입력 %s는 그대로 둔다 / preserves unlisted input verbatim', (input) => {
    expect(canonicalSymbol(input)).toBe(input)
  })
})
