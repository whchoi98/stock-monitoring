/**
 * 화면에만 쓰는 한국어 이름 — 백엔드 값(업종, 지표 이름)은 필터, CSV, AI 프롬프트가 쓰므로 바꾸지 않는다.
 * Korean names for display only. The backend values feed filters, CSV and AI prompts, so they stay as they are.
 */
import type { Indicator } from '../api/types.ts'

/** 키는 `backend/app/core/config.py`의 업종 이름 / Keys are the sector names in `backend/app/core/config.py` */
const SECTOR_LABEL: Record<string, string> = {
  Airlines: '항공',
  Auto: '자동차',
  'Auto Parts': '자동차 부품',
  Battery: '배터리',
  Bio: '바이오',
  Chemical: '화학',
  Communication: '커뮤니케이션',
  Components: '전자부품',
  Construction: '건설',
  Consumer: '소비재',
  Cosmetics: '화장품',
  Electronics: '전자',
  Energy: '에너지',
  Entertainment: '엔터테인먼트',
  Financial: '금융',
  Fintech: '핀테크',
  Gaming: '게임',
  Healthcare: '헬스케어',
  Holding: '지주회사',
  'IT Services': 'IT 서비스',
  Industrial: '산업재',
  Insurance: '보험',
  Internet: '인터넷',
  Materials: '소재',
  'Non-Ferrous': '비철금속',
  'Real Estate': '부동산',
  Securities: '증권',
  Semiconductor: '반도체',
  Shipbuilding: '조선',
  Shipping: '해운',
  Steel: '철강',
  Technology: '기술',
  Telecom: '통신',
  Tobacco: '담배',
  Transportation: '운송',
  Utilities: '유틸리티',
}

/** 키는 Yahoo 심볼 / Keys are Yahoo symbols */
const INDICATOR_LABEL: Record<string, string> = {
  'BTC-USD': '비트코인',
  'CL=F': 'WTI 원유',
  'CNY=X': '위안/달러',
  'ETH-USD': '이더리움',
  'EURUSD=X': '유로/달러',
  'GC=F': '금',
  'HG=F': '구리',
  'JPY=X': '엔/달러',
  'KRW=X': '원/달러',
  'SI=F': '은',
  '^TNX': '미 국채 10년',
}

/** 경제지표의 국가 / The country of an economic release */
export const COUNTRY_LABEL = { US: '미국', KR: '한국' } as const

export function sectorLabel(sector: string): string {
  return SECTOR_LABEL[sector] ?? sector
}

export function indicatorLabel({ symbol, name }: Pick<Indicator, 'symbol' | 'name'>): string {
  return INDICATOR_LABEL[symbol] ?? name
}
