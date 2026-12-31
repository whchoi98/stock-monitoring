/**
 * 백엔드 응답 타입 — `backend/app/models.py`의 pydantic 모델과 1:1 대응.
 * Backend response types, mapped 1:1 onto the pydantic models in `backend/app/models.py`.
 *
 * 필드명은 백엔드가 내보내는 그대로(snake_case) 둔다 — 백엔드는 camelCase 변환을 하지 않는다.
 * 유일한 camelCase는 envelope의 `asOf`/`marketOpen`이다.
 * Field names stay exactly as the backend emits them (snake_case); the backend performs no camelCase
 * conversion. The only camelCase keys are the envelope's `asOf`/`marketOpen`.
 */
import type { Currency } from '../lib/format.ts'

/** 시장 코드 — 백엔드는 항상 소문자로 내보낸다 / Market code; the backend always emits lower case */
export type Market = 'us' | 'kr'

/** 기간수익률 기간 (백엔드 `returns` 키) / Period-return windows (the backend's `returns` keys) */
export type Period = '1w' | '1m' | '3m' | '1y'

/**
 * 차트 기간 — 기간수익률의 네 창에 6개월·5년(주봉)을 더한 것. 백엔드 `CHART_TTL` 키와 같다.
 * Chart windows: the four return windows plus six months and five years (weekly bars); identical to the backend's `CHART_TTL` keys.
 */
export type ChartPeriod = Period | '6m' | '5y'

/** 뉴스·AI 요청 언어 / Language of a news item and of an AI request */
export type Language = 'ko' | 'en'

/**
 * 모든 응답의 공통 래퍼 / The wrapper every response carries.
 *
 * `asOf`는 데이터가 만들어진 시각(캐시 시각), `marketOpen`은 응답 시점의 장중 여부다.
 * `asOf` is when the data was produced (its cache timestamp); `marketOpen` is the open flag at response time.
 */
export interface Envelope<T> {
  asOf: string
  marketOpen: boolean
  data: T
}

// ---------------------------------------------------------------------------
// 시세 / Quotes
// ---------------------------------------------------------------------------

/** 개별 주식 시세 / An individual stock quote */
export interface Quote {
  symbol: string
  name: string
  /**
   * 한글 종목명 (`config.STOCK_NAMES_KO`) — 검색(한글·초성)과 보조 표시용. 유니버스 밖이면 null.
   * 테스트 픽스처가 생략할 수 있어 선택 필드로 둔다.
   * The Korean name (`config.STOCK_NAMES_KO`) for search (Hangul, initials) and secondary display; null outside the
   * universe. Optional so fixtures may omit it.
   */
  name_ko?: string | null
  price: number
  change: number
  change_pct: number
  volume: number
  market: Market
  currency: Currency
  sector: string
  /** 시총은 B12 스케줄러가 별도 주기로 채우므로 아직 없을 수 있다 / Filled on a separate cycle, so it can be absent */
  market_cap: number | null
}

/** 시장 지수 / A market index */
export interface IndexQuote {
  symbol: string
  name: string
  value: number
  change: number
  change_pct: number
}

/** 경제 지표 / An economic indicator */
export interface Indicator {
  symbol: string
  name: string
  value: number
  change: number
  change_pct: number
  unit: string
}

// ---------------------------------------------------------------------------
// 뉴스 / News
// ---------------------------------------------------------------------------

/** 뉴스 아이템 / A news item */
export interface NewsItem {
  id: string
  title: string
  link: string
  source: string
  published: string
  language: Language
}

// ---------------------------------------------------------------------------
// 차트 / Chart
// ---------------------------------------------------------------------------

/** 캔들 (OHLCV) / A candle (OHLCV) */
export interface Candle {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

/** 이동평균 크로스 신호 / A moving-average cross signal */
export interface CrossSignal {
  time: string
  kind: 'golden' | 'dead'
}

/**
 * 차트 응답 / The chart response.
 *
 * `ma5`/`ma20`은 `candles`와 같은 길이이고, 이동평균이 아직 성립하지 않는 앞쪽 구간은 null이다.
 * `ma5`/`ma20` are as long as `candles`; the leading region where the average is not yet defined is null.
 */
export interface ChartData {
  symbol: string
  period: ChartPeriod
  candles: Candle[]
  ma5: (number | null)[]
  ma20: (number | null)[]
  signals: CrossSignal[]
}

// ---------------------------------------------------------------------------
// 종목 상세 / Stock detail
// ---------------------------------------------------------------------------

/**
 * 종목 상세 (백엔드 `StockDetailResponse`) / Stock detail (the backend's `StockDetailResponse`).
 *
 * **단위 — 퍼센트 계열 필드는 모두 퍼센트 스케일이다 / Units: every percent-like field is percent-scale:**
 * - `returns`의 값과 `change_pct`/`day_change_pct`: **퍼센트 스케일** (1.5 === +1.5%).
 * - `dividend_yield`: **퍼센트 스케일** (0.35 === 0.35%).
 * 어느 필드도 100을 곱하지 않는다 — 곱하면 배당수익률이 100배로 부풀어 표시된다.
 * None of them is multiplied by 100; doing so would inflate the dividend yield a hundredfold.
 *
 * *(정정 2026-08-02: 원문은 `dividend_yield`가 "원시 분수(0.0044 === 0.44%)"라며 ×100을 지시했다.
 * 라이브 Yahoo 응답 확인 결과 yfinance는 퍼센트 값을 준다 — AAPL `dividendYield` = 0.35 = 0.35%.
 * 그대로 곱했다면 0.35%가 35%로 표시됐다. 백엔드는 값을 변환하지 않고 그대로 전달한다.)*
 * *(Correction 2026-08-02: this used to call `dividend_yield` a raw fraction (0.0044 === 0.44%) and
 * mandate a x100. Live Yahoo data says otherwise - yfinance reports percent: AAPL `dividendYield` = 0.35,
 * i.e. 0.35%. Following the old note would have rendered 0.35% as 35%. The backend passes the value
 * through unchanged.)*
 *
 * 가격 계열(`price`/`change`/`change_pct`/`volume`)은 요청 시점에 45초 시세 캐시에서 덮어써진다.
 * `day_change`/`day_change_pct`는 `change`/`change_pct`의 미러 필드다 (TUI 호환).
 * The price-like fields are overlaid at request time from the 45s quote cache, and
 * `day_change`/`day_change_pct` mirror `change`/`change_pct` (TUI compatibility).
 */
export interface StockDetail {
  symbol: string
  name: string
  /** 한글 종목명 — `Quote.name_ko`와 같다 / The Korean name, as on `Quote.name_ko` */
  name_ko?: string | null
  market: Market
  currency: Currency
  price: number
  change: number
  change_pct: number
  open_price: number
  high: number
  low: number
  prev_close: number
  volume: number
  avg_volume: number
  /**
   * Quote.market_cap과 달리 null이 아니라 결측을 0으로 채운다 (백엔드 `_fast_float`).
   * `formatMarketCap`이 0 이하를 "—"로 처리하므로 그대로 넘기면 된다.
   * Unlike Quote.market_cap this is never null; a miss becomes 0 (the backend's `_fast_float`).
   * `formatMarketCap` renders anything <= 0 as "—", so it can be passed through as-is.
   */
  market_cap: number
  week52_high: number
  week52_low: number
  day_change: number
  day_change_pct: number
  sector: string
  /** 펀더멘털은 yfinance 부분 실패 시 결측 / Fundamentals are absent when yfinance partially fails */
  pe_ratio: number | null
  eps: number | null
  /** 퍼센트 스케일 (0.35 === 0.35%) — ×100 금지 / Percent scale (0.35 === 0.35%); never multiply by 100 */
  dividend_yield: number | null
  beta: number | null
  pbr: number | null
  /** 기간수익률 (퍼센트 스케일). 이력이 짧으면 값이 null, 조회 실패 시 dict 자체가 null.
   *  Period returns in percent scale; null per key when history is short, null overall on failure. */
  returns: Partial<Record<Period, number | null>> | null
  last_updated: string | null
}

// ---------------------------------------------------------------------------
// 호가 / 수급 (시뮬레이션) / Order book and investor flows (simulated)
// ---------------------------------------------------------------------------

/** 호가 한 줄 / One order book row */
export interface OrderBookEntry {
  price: number
  qty: number
  side: 'bid' | 'ask'
}

/**
 * 호가 응답 / The order book response.
 *
 * `entries`는 매도 10 + 매수 10을 기대하지만 엣지 케이스에서는 더 적을 수 있다 — 길이를 가정하지 말 것.
 * `entries` normally holds 10 asks plus 10 bids, but edge cases yield fewer; never assume a length.
 * `simulated`는 항상 true다 — `SimulatedBadge` 표시 의무를 뜻한다.
 * `simulated` is always true, which mandates the `SimulatedBadge`.
 */
export interface OrderBookData {
  symbol: string
  market: Market
  price: number
  entries: OrderBookEntry[]
  simulated: true
}

/** 투자자별 수급 한 줄 (금액이 아니라 시뮬레이션 수량) / One investor-flow row (simulated quantities, not amounts) */
export interface InvestorRow {
  date: string
  individual: number
  foreign: number
  institution: number
}

/**
 * 수급 응답 — 최근 10영업일 / The investor-flow response, the last ten sessions.
 *
 * 이력이 짧으면 10행보다 적을 수 있다 / Fewer than ten rows when the history is short.
 */
export interface InvestorsData {
  symbol: string
  market: Market
  rows: InvestorRow[]
  simulated: true
}

// ---------------------------------------------------------------------------
// 시장 개요 / Overview
// ---------------------------------------------------------------------------

/**
 * 한 시장의 요약 / One market's summary.
 *
 * `advancing`/`declining`은 `change_pct`가 정확히 0인 보합을 어느 쪽에도 넣지 않는다.
 * 상위 리스트는 각각 최대 3건이며, 종목이 적으면 더 짧다.
 * A quote at exactly 0 counts as neither advancing nor declining. Each leader list holds at most three.
 */
export interface MarketSummary {
  advancing: number
  declining: number
  top_gainers: Quote[]
  top_losers: Quote[]
  volume_leaders: Quote[]
}

/** 섹터 평균 등락 / A sector's average move */
export interface SectorRow {
  sector: string
  avg_change_pct: number
  count: number
}

/** 시장 개요 — 지수 + 지표 + 시장요약 + 섹터 / The overview: indices, indicators, summaries and sectors */
export interface Overview {
  indices: IndexQuote[]
  indicators: Indicator[]
  summary: Record<Market, MarketSummary>
  sectors: Record<Market, SectorRow[]>
}

// ---------------------------------------------------------------------------
// 종목 지표, 글로벌 자산, 경제지표 일정 / Stock metrics, global assets, economic releases
// ---------------------------------------------------------------------------

/**
 * 종목 찾기와 비교가 쓰는 느린 값. 현재가와 비교하는 값은 화면이 실시간 가격으로 계산한다. Yahoo가 주지 않는 값은 null이다
 * (한국 종목의 PER, PBR). `dividend_yield`는 퍼센트 스케일이다.
 * Slow-moving values behind the screener and the comparison; anything relative to the price is computed from the live
 * quote. What Yahoo omits is null (KR ratios). `dividend_yield` is percent-scale.
 */
export interface StockMetrics {
  symbol: string
  week52_high: number | null
  week52_low: number | null
  ma50: number | null
  ma200: number | null
  avg_volume: number | null
  pe_ratio: number | null
  forward_pe: number | null
  pbr: number | null
  dividend_yield: number | null
  /** 1(적극 매수)~5(매도) / 1 (strong buy) to 5 (sell) */
  analyst_rating: number | null
  /** 다음 실적 발표 (ISO UTC) / Next earnings release (ISO UTC) */
  earnings_at: string | null
  /** Yahoo의 추정 일정이면 true / True when the date is Yahoo's estimate */
  earnings_estimated: boolean
}

/** 백엔드 `config.GLOBAL_ASSETS`의 묶음 / The groups of the backend's `config.GLOBAL_ASSETS` */
export type AssetGroup = 'americas' | 'asia' | 'europe' | 'fx' | 'rates' | 'commodity' | 'crypto' | 'etf_us' | 'etf_kr'

export interface GlobalAsset {
  symbol: string
  name: string
  group: AssetGroup
  /** `""`(지수), `"%"`(금리), `"USD"`, `"KRW"` / Empty for an index, `"%"` for a yield */
  unit: string
  value: number
  change: number
  change_pct: number
  week52_high: number | null
  week52_low: number | null
}

export interface EconomicEvent {
  name: string
  /** 주요 지표만 한국어 이름이 있다 / Only the major releases carry a Korean name */
  name_ko: string | null
  country: 'US' | 'KR'
  at: string
  period: string
  unit: string
  actual: number | null
  expected: number | null
  previous: number | null
  major: boolean
  /** Yahoo가 여러 날에 되풀이한 일정이라 날짜가 확정되지 않았다 / Repeated across days by Yahoo, so the date is not settled */
  unconfirmed: boolean
}

// ---------------------------------------------------------------------------
// AI 분석 / AI analysis
// ---------------------------------------------------------------------------

/**
 * 종목 AI 분석 결과 — `analysis`는 한국어 마크다운. 질문으로 요청했으면 `question`(정규화된 질문)이 함께 온다 — 캐시
 * 히트에서도 화면이 무엇에 대한 답인지 알 수 있다.
 * Stock AI analysis; `analysis` is Korean markdown. When requested with a question, `question` (normalised) comes along,
 * so even a cache hit tells the screen what was answered.
 */
export interface StockAnalysis {
  symbol: string
  analysis: string
  question?: string
}

/**
 * 종목 AI 분석의 선택 본문 — 사용자 질문 (백엔드 `StockQuestionRequest`, 정규화 후 1~200자).
 * The optional stock-analysis body: the user's question (the backend's `StockQuestionRequest`, 1–200 chars normalised).
 */
export interface StockQuestionRequest {
  question: string
}

/** 기사 AI 분석 요청 본문 / The article AI analysis request body */
export interface ArticleAnalysisRequest {
  url: string
  title: string
  language: Language
}

/** 기사 AI 분석 결과 — 요청 필드를 되돌려주고 `analysis`는 한국어 마크다운 / Echoes the request; `analysis` is Korean markdown */
export interface ArticleAnalysis extends ArticleAnalysisRequest {
  analysis: string
}
