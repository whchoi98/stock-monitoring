/**
 * 시장 지도의 배치 계산 — 시가총액 면적의 트리맵(squarified, Bruls 외 2000)과 등락률 색 농도. DOM과 무관한 순수 함수다.
 * Layout for the market map: a squarified treemap (Bruls et al., 2000) sized by market cap, plus the colour strength of
 * a move. Pure functions with no DOM.
 */
import type { Quote } from '../api/types.ts'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Tile<T> {
  item: T
  rect: Rect
}

export interface SectorGroup {
  sector: string
  rect: Rect
  /** 이름을 쓸 자리가 있는지 — 없으면 타일이 그 높이까지 쓴다 / Whether the name fits; when it does not, tiles use that height */
  labelled: boolean
  tiles: Tile<Quote>[]
}

/** 작은 업종을 묶는 이름 / The name small sectors fold into */
export const OTHER_SECTOR = '기타'
/** 업종 이름 줄의 높이(px) / Height of a sector's name row */
export const SECTOR_LABEL_HEIGHT = 18

/** 이보다 작은 업종은 이름도 색도 읽히지 않아 묶는다 (한국은 업종이 33개) / Below this a sector is unreadable, so it folds (KR has 33) */
const MIN_SECTOR_SHARE = 0.02
/** 색이 가장 진해지는 등락률(%) / The move at which colour is strongest */
export const HEAT_CAP_PCT = 3
/** 등락색을 섞는 최대 비율(%) — 두 테마에서 `--text-strong` 글자 대비 4.5:1 이상을 유지한다 / Most price colour mixed in; keeps text above 4.5:1 in both themes */
const MAX_MIX_PERCENT = 60

/** 한 줄에서 가장 길쭉한 타일의 가로세로비 / The worst aspect ratio in a row of tiles */
function worstRatio(areas: number[], side: number): number {
  const sum = areas.reduce((total, area) => total + area, 0)
  const thickness = sum / side
  return Math.max(...areas.map((area) => {
    const length = area / thickness
    return Math.max(length / thickness, thickness / length)
  }))
}

/**
 * 값에 비례하는 면적으로 영역을 채운다 — 큰 값부터, 짧은 변을 따라 정사각형에 가깝게.
 * Fill an area with tiles proportional to their values: largest first, laid along the shorter side, near-square.
 */
export function squarify<T>(items: readonly T[], valueOf: (item: T) => number, area: Rect): Tile<T>[] {
  const sorted = items.filter((item) => valueOf(item) > 0).sort((a, b) => valueOf(b) - valueOf(a))
  const total = sorted.reduce((sum, item) => sum + valueOf(item), 0)
  if (total === 0 || area.width <= 0 || area.height <= 0) return []

  const scale = (area.width * area.height) / total
  const tiles: Tile<T>[] = []
  let { x, y, width, height } = area
  let start = 0
  while (start < sorted.length) {
    const side = Math.min(width, height)
    const row = [valueOf(sorted[start]) * scale]
    // 다음 타일을 더해 가장 길쭉한 비율이 나빠지기 직전까지 한 줄에 모은다 / Grow the row until adding a tile worsens its worst ratio
    while (start + row.length < sorted.length) {
      const next = [...row, valueOf(sorted[start + row.length]) * scale]
      if (worstRatio(next, side) > worstRatio(row, side)) break
      row.push(next[next.length - 1])
    }

    const thickness = row.reduce((sum, value) => sum + value, 0) / side
    let offset = 0
    for (const [index, value] of row.entries()) {
      const length = value / thickness
      tiles.push({
        item: sorted[start + index],
        rect: width >= height
          ? { x, y: y + offset, width: thickness, height: length }
          : { x: x + offset, y, width: length, height: thickness },
      })
      offset += length
    }
    if (width >= height) {
      x += thickness
      width -= thickness
    } else {
      y += thickness
      height -= thickness
    }
    start += row.length
  }
  return tiles
}

const capOf = (quote: Quote) => quote.market_cap ?? 0
const totalCap = (quotes: Quote[]) => quotes.reduce((sum, quote) => sum + capOf(quote), 0)

/** 업종별로 묶어 큰 업종부터 배치한다 / Group by sector and lay the sectors out largest first */
export function layoutMarketMap(quotes: readonly Quote[], width: number, height: number): { groups: SectorGroup[]; missing: number } {
  const sized = quotes.filter((quote) => capOf(quote) > 0)
  const bySector = new Map<string, Quote[]>()
  for (const quote of sized) bySector.set(quote.sector, [...(bySector.get(quote.sector) ?? []), quote])
  const small = [...bySector].filter(([, members]) => totalCap(members) < totalCap(sized) * MIN_SECTOR_SHARE)
  if (small.length > 1) {
    for (const [sector] of small) bySector.delete(sector)
    bySector.set(OTHER_SECTOR, small.flatMap(([, members]) => members))
  }

  const groups = squarify([...bySector], ([, members]) => totalCap(members), { x: 0, y: 0, width, height })
    .map(({ item: [sector, members], rect }): SectorGroup => {
      const labelled = rect.width >= 64 && rect.height >= SECTOR_LABEL_HEIGHT * 2.5
      const top = labelled ? SECTOR_LABEL_HEIGHT : 0
      const inner = { x: rect.x, y: rect.y + top, width: rect.width, height: rect.height - top }
      return { sector, rect, labelled, tiles: squarify(members, capOf, inner) }
    })
  return { groups, missing: quotes.length - sized.length }
}

/** 등락색을 섞는 비율(%) — 등락폭에 비례하고 ±3%에서 멈춘다 / The share of price colour to mix: proportional to the move, capped at ±3% */
export function heatPercent(changePct: number): number {
  return Math.min(Math.abs(changePct) / HEAT_CAP_PCT, 1) * MAX_MIX_PERCENT
}
