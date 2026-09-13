/**
 * 이전 유니버스에서 잘못 붙인 KOSPI 심볼만 정정한다. 다른 심볼의 시장·통화는 접미사로 추측하지 않는다.
 * Correct only the KOSPI symbols mislabelled in the old universe; never infer another symbol's market or currency.
 */
const LEGACY_SYMBOL_ALIASES: ReadonlyMap<string, string> = new Map([
  ['259960.KQ', '259960.KS'],
  ['326030.KQ', '326030.KS'],
  ['323410.KQ', '323410.KS'],
  ['361610.KQ', '361610.KS'],
  ['352820.KQ', '352820.KS'],
])

/** 조회할 별칭만 대소문자·공백을 정규화한다 / Normalize only the alias lookup, preserving unlisted input */
export function canonicalSymbol(symbol: string): string {
  return LEGACY_SYMBOL_ALIASES.get(symbol.trim().toUpperCase()) ?? symbol
}
