/**
 * 비교 화면의 테마 — 같은 사업을 하거나 한 그룹에 속한 상장사를 최대 다섯 개씩 묶는다. 매수 추천이 아니다.
 * Themes for the comparison screen: up to five listed companies in one business or one Korean group. Not recommendations.
 *
 * 종목은 백엔드 목록(`backend/app/core/config.py`)에 있어야 하고 이름은 그 한글명의 앞부분이어야 한다. 테스트가 둘 다 검사한다.
 * Every symbol must be in the backend catalog and every name must start its Korean name there; a test checks both.
 */
import { MARKET_LABEL } from './markets.ts'

export const THEME_GROUPS = [
  { key: 'chips', label: 'AI와 반도체' },
  { key: 'tech', label: '소프트웨어와 플랫폼' },
  { key: 'mobility', label: '자동차와 배터리' },
  { key: 'finance', label: '금융' },
  { key: 'health', label: '바이오와 헬스케어' },
  { key: 'industry', label: '산업과 방위' },
  { key: 'energy', label: '에너지와 소재' },
  { key: 'consumer', label: '소비재' },
  { key: 'groups', label: '한국 그룹' },
] as const

export type ThemeGroup = (typeof THEME_GROUPS)[number]

export interface CompareTheme {
  group: ThemeGroup['key']
  label: string
  symbols: readonly string[]
}

const theme = (group: ThemeGroup['key'], label: string, symbols: string): CompareTheme => ({ group, label, symbols: symbols.split(' ') })

export const COMPARE_THEMES: readonly CompareTheme[] = [
  theme('chips', '생성형 AI', 'ANT AMZN GOOGL MSFT META'),
  theme('chips', 'AI 반도체', 'NVDA AVGO AMD MRVL INTC'),
  theme('chips', '미국과 한국 반도체', 'NVDA AVGO 005930.KS 000660.KS'),
  theme('chips', '메모리와 저장장치', '005930.KS 000660.KS MU SNDK WDC'),
  theme('chips', '미국 반도체 장비', 'AMAT LRCX KLAC'),
  theme('chips', '한국 반도체 장비', '042700.KS 036930.KQ 240810.KQ 039030.KQ 319660.KQ'),
  theme('chips', '한국 반도체 소재와 부품', '058470.KQ 095340.KQ 014680.KS'),
  theme('chips', '아날로그 반도체', 'TXN ADI MPWR'),
  theme('chips', 'AI 서버와 네트워크', 'DELL ANET CSCO APH VRT'),
  theme('chips', 'AI 전력 인프라', 'GEV ETN VRT CEG PWR'),
  theme('chips', '한국 기판과 전자부품', '009150.KS 011070.KS 007660.KS 353200.KS 222800.KQ'),

  theme('tech', '미국 대형 기술주', 'AAPL MSFT GOOGL AMZN NVDA'),
  theme('tech', '클라우드', 'AMZN MSFT GOOGL ORCL'),
  theme('tech', '기업용 소프트웨어', 'CRM NOW ADBE INTU ORCL'),
  theme('tech', '데이터 소프트웨어', 'PLTR SNOW DDOG'),
  theme('tech', '사이버보안', 'CRWD PANW FTNT NET 053800.KQ'),
  theme('tech', 'IT 서비스', 'ACN IBM 018260.KS 064400.KS 307950.KS'),
  theme('tech', '한국 인터넷', '035420.KS 035720.KS 181710.KS'),
  theme('tech', '한국 게임', '259960.KS 036570.KS 251270.KS'),
  theme('tech', '콘텐츠와 엔터테인먼트', 'NFLX DIS 352820.KS 041510.KQ'),
  theme('tech', '전자상거래', 'AMZN SHOP MELI'),
  theme('tech', '예약과 배달 플랫폼', 'UBER ABNB BKNG DASH'),
  theme('tech', '스마트폰과 가전', 'AAPL 005930.KS 066570.KS'),
  theme('tech', '미국 통신', 'TMUS VZ T CMCSA'),
  theme('tech', '한국 통신', '017670.KS 030200.KS 032640.KS'),

  theme('mobility', '자동차', 'TSLA GM 005380.KS 000270.KS'),
  theme('mobility', '자동차 부품', '012330.KS 204320.KS 018880.KS 005850.KS 161390.KS'),
  theme('mobility', '배터리 셀', '373220.KS 006400.KS 096770.KS'),
  theme('mobility', '배터리 소재', '003670.KS 247540.KQ 066970.KS 450080.KS 020150.KS'),

  theme('finance', '은행', 'JPM BAC 105560.KS 055550.KS'),
  theme('finance', '미국 은행', 'JPM BAC WFC C USB'),
  theme('finance', '한국 금융지주', '105560.KS 055550.KS 086790.KS 316140.KS 138040.KS'),
  theme('finance', '한국 지방 금융지주', '138930.KS 175330.KS 139130.KS'),
  theme('finance', '투자은행', 'GS MS UBS'),
  theme('finance', '한국 증권', '006800.KS 071050.KS 005940.KS 016360.KS 039490.KS'),
  theme('finance', '카드와 결제', 'V MA AXP COF 029780.KS'),
  theme('finance', '자산운용', 'BLK BX KKR BN BAM'),
  theme('finance', '거래소와 신용평가', 'SPGI MCO ICE CME'),
  theme('finance', '미국 손해보험', 'PGR CB TRV'),
  theme('finance', '한국 보험', '032830.KS 000810.KS 088350.KS 005830.KS 001450.KS'),
  theme('finance', '보험 중개', 'MRSH AON AJG'),

  theme('health', '글로벌 제약', 'LLY JNJ ABBV MRK AZN'),
  theme('health', '비만 치료제', 'LLY AMGN PFE 128940.KS 087010.KQ'),
  theme('health', '미국 바이오', 'AMGN GILD VRTX REGN MRNA'),
  theme('health', '의료기기', 'ISRG ABT SYK BSX MDT'),
  theme('health', '미국 의료보험', 'UNH CVS ELV CI'),
  theme('health', '한국 바이오 대형주', '207940.KS 068270.KS 196170.KQ 326030.KS'),
  theme('health', '한국 신약 개발', '141080.KQ 298380.KQ 310210.KQ 226950.KQ'),
  theme('health', '한국 제약', '000100.KS 128940.KS 009420.KS'),
  theme('health', '피부 미용 의료', '145020.KQ 214150.KQ 214450.KQ'),

  theme('industry', '미국 방산', 'LMT RTX NOC GD'),
  theme('industry', '한국 방산', '012450.KS 064350.KS 079550.KS 047810.KS 272210.KS'),
  theme('industry', '우주와 항공기', 'SPCX BA GE HWM 047810.KS'),
  theme('industry', '조선', '329180.KS 042660.KS 010140.KS 009540.KS'),
  theme('industry', '한국 전력기기', '267260.KS 298040.KS 010120.KS 062040.KS 103590.KS'),
  theme('industry', '전선', '006260.KS 001440.KS 000500.KS'),
  theme('industry', '원자력', 'CEG GEV 034020.KS 052690.KS 000720.KS'),
  theme('industry', '로봇', '277810.KQ 454910.KS 108490.KQ 058610.KQ'),
  theme('industry', '건설기계와 농기계', 'CAT DE 241560.KS 267270.KS'),
  theme('industry', '산업 자동화와 부품', 'HON ETN EMR PH ITW'),
  theme('industry', '한국 건설', '000720.KS 028050.KS 047040.KS 006360.KS'),
  theme('industry', '택배와 물류', 'UPS FDX 086280.KS'),
  theme('industry', '미국 철도', 'UNP CSX NSC'),
  theme('industry', '해운과 항공', '011200.KS 028670.KS 003490.KS'),

  theme('energy', '석유와 가스', 'XOM CVX TTE COP'),
  theme('energy', '정유', 'VLO MPC PSX 010950.KS 096770.KS'),
  theme('energy', '가스 수송', 'WMB KMI TRGP'),
  theme('energy', '전력', 'NEE SO DUK AEP 015760.KS'),
  theme('energy', '금과 구리 광산', 'NEM AEM SCCO FCX'),
  theme('energy', '한국 철강과 비철금속', '005490.KS 004020.KS 010130.KS'),
  theme('energy', '한국 화학', '051910.KS 011170.KS 009830.KS 011780.KS'),
  theme('energy', '산업용 가스와 도료', 'LIN SHW ECL'),
  theme('energy', '리츠와 부동산', 'WELL PLD EQIX AMT SPG'),

  theme('consumer', '미국 유통', 'WMT COST TGT TJX'),
  theme('consumer', '한국 유통', '139480.KS 004170.KS 023530.KS 282330.KS'),
  theme('consumer', '음료와 외식', 'KO PEP MNST MCD SBUX'),
  theme('consumer', '한국 식품', '003230.KS 271560.KS 097950.KS 004370.KS'),
  theme('consumer', '한국 화장품', '278470.KS 090430.KS 051900.KS 192820.KS 161890.KS'),
  theme('consumer', '담배', 'PM MO 033780.KS'),
  theme('consumer', '의류와 신발', 'NKE 383220.KS 111770.KS'),
  theme('consumer', '여행과 숙박', 'BKNG MAR HLT RCL ABNB'),
  theme('consumer', '생활용품', 'PG CL 051900.KS'),
  theme('consumer', '집수리와 건자재', 'HD LOW SHW'),

  theme('groups', '삼성그룹', '005930.KS 207940.KS 028260.KS 032830.KS 006400.KS'),
  theme('groups', 'SK그룹', '000660.KS 402340.KS 034730.KS 017670.KS 096770.KS'),
  theme('groups', '현대차그룹', '005380.KS 000270.KS 012330.KS 307950.KS 086280.KS'),
  theme('groups', 'LG그룹', '373220.KS 066570.KS 051910.KS 003550.KS 064400.KS'),
  theme('groups', '한화그룹', '012450.KS 042660.KS 272210.KS 000880.KS 009830.KS'),
  theme('groups', 'HD현대그룹', '329180.KS 009540.KS 267260.KS 267250.KS 443060.KS'),
  theme('groups', '포스코그룹', '005490.KS 003670.KS 047050.KS 022100.KS'),
  theme('groups', '카카오그룹', '035720.KS 323410.KS 377300.KS'),
  theme('groups', '에코프로그룹', '086520.KQ 247540.KQ 450080.KS'),
]

/** 카드에 쓰는 짧은 이름 / The short names shown on the cards */
const NAME: Record<string, string> = {
  ANT: '앤트로픽', AMZN: '아마존', GOOGL: '알파벳', MSFT: '마이크로소프트', META: '메타', NVDA: '엔비디아', AVGO: '브로드컴', AMD: 'AMD', MRVL: '마벨',
  INTC: '인텔', '005930.KS': '삼성전자', '000660.KS': 'SK하이닉스', MU: '마이크론', SNDK: '샌디스크', WDC: '웨스턴 디지털', AMAT: '어플라이드 머티어리얼즈',
  LRCX: '램리서치', KLAC: 'KLA', '042700.KS': '한미반도체', '036930.KQ': '주성엔지니어링', '240810.KQ': '원익IPS', '039030.KQ': '이오테크닉스',
  '319660.KQ': '피에스케이', '058470.KQ': '리노공업', '095340.KQ': 'ISC', '014680.KS': '한솔케미칼', TXN: '텍사스 인스트루먼트', ADI: '아날로그 디바이스',
  MPWR: '모놀리식 파워', DELL: '델', ANET: '아리스타', CSCO: '시스코', APH: '암페놀', VRT: '버티브', GEV: 'GE 버노바', ETN: '이튼', CEG: '컨스텔레이션',
  PWR: '콴타', '009150.KS': '삼성전기', '011070.KS': 'LG이노텍', '007660.KS': '이수페타시스', '353200.KS': '대덕전자', '222800.KQ': '심텍',
  AAPL: '애플', ORCL: '오라클', CRM: '세일즈포스', NOW: '서비스나우', ADBE: '어도비', INTU: '인튜이트', PLTR: '팔란티어', SNOW: '스노우플레이크', DDOG: '데이터독',
  CRWD: '크라우드스트라이크', PANW: '팰로앨토', FTNT: '포티넷', NET: '클라우드플레어', '053800.KQ': '안랩', ACN: '액센츄어', IBM: 'IBM',
  '018260.KS': '삼성에스디에스', '064400.KS': 'LG씨엔에스', '307950.KS': '현대오토에버', '035420.KS': '네이버', '035720.KS': '카카오',
  '181710.KS': 'NHN', '259960.KS': '크래프톤', '036570.KS': '엔씨', '251270.KS': '넷마블', NFLX: '넷플릭스', DIS: '월트 디즈니',
  '352820.KS': '하이브', '041510.KQ': '에스엠', SHOP: '쇼피파이', MELI: '메르카도리브레', UBER: '우버', ABNB: '에어비앤비', BKNG: '부킹', DASH: '도어대시',
  '066570.KS': 'LG전자', TMUS: '티모바일', VZ: '버라이즌', T: 'AT&T', CMCSA: '컴캐스트', '017670.KS': 'SK텔레콤', '030200.KS': 'KT',
  '032640.KS': 'LG유플러스', TSLA: '테슬라', GM: '제너럴 모터스', '005380.KS': '현대차', '000270.KS': '기아', '012330.KS': '현대모비스',
  '204320.KS': 'HL만도', '018880.KS': '한온시스템', '005850.KS': '에스엘', '161390.KS': '한국타이어', '373220.KS': 'LG에너지솔루션',
  '006400.KS': '삼성SDI', '096770.KS': 'SK이노베이션', '003670.KS': '포스코퓨처엠', '247540.KQ': '에코프로비엠', '066970.KS': '엘앤에프',
  '450080.KS': '에코프로머티', '020150.KS': '롯데에너지머티리얼즈', JPM: 'JP모건', BAC: '뱅크 오브 아메리카', '105560.KS': 'KB금융', '055550.KS': '신한지주',
  WFC: '웰스파고', C: '씨티그룹', USB: 'U.S. 뱅코프', '086790.KS': '하나금융지주', '316140.KS': '우리금융지주', '138040.KS': '메리츠금융지주',
  '138930.KS': 'BNK금융지주', '175330.KS': 'JB금융지주', '139130.KS': 'iM금융지주', GS: '골드만삭스', MS: '모건스탠리', UBS: 'UBS',
  '006800.KS': '미래에셋증권', '071050.KS': '한국금융지주', '005940.KS': 'NH투자증권', '016360.KS': '삼성증권', '039490.KS': '키움증권', V: '비자',
  MA: '마스터카드', AXP: '아메리칸 익스프레스', COF: '캐피털 원', '029780.KS': '삼성카드', BLK: '블랙록', BX: '블랙스톤', KKR: 'KKR', BN: '브룩필드',
  BAM: '브룩필드 자산운용', SPGI: 'S&P 글로벌', MCO: '무디스', ICE: '인터콘티넨털', CME: 'CME', PGR: '프로그레시브', CB: '처브', TRV: '트래블러스',
  '032830.KS': '삼성생명', '000810.KS': '삼성화재', '088350.KS': '한화생명', '005830.KS': 'DB손해보험', '001450.KS': '현대해상', MRSH: '마쉬 앤 맥레넌',
  AON: '에이온', AJG: '아서 J. 갤러거', LLY: '일라이 릴리', JNJ: '존슨앤드존슨', ABBV: '애브비', MRK: '머크', AZN: '아스트라제네카', AMGN: '암젠', PFE: '화이자',
  '128940.KS': '한미약품', '087010.KQ': '펩트론', GILD: '길리어드', VRTX: '버텍스', REGN: '리제네론', MRNA: '모더나', ISRG: '인튜이티브', ABT: '애보트',
  SYK: '스트라이커', BSX: '보스턴 사이언티픽', MDT: '메드트로닉', UNH: '유나이티드헬스', CVS: 'CVS', ELV: '엘리번스', CI: '시그나', '207940.KS': '삼성바이오로직스',
  '068270.KS': '셀트리온', '196170.KQ': '알테오젠', '326030.KS': 'SK바이오팜', '141080.KQ': '리가켐바이오', '298380.KQ': '에이비엘바이오',
  '310210.KQ': '보로노이', '226950.KQ': '올릭스', '000100.KS': '유한양행', '009420.KS': '한올바이오파마', '145020.KQ': '휴젤', '214150.KQ': '클래시스',
  '214450.KQ': '파마리서치', LMT: '록히드 마틴', RTX: 'RTX', NOC: '노스럽 그러먼', GD: '제너럴 다이내믹스', '012450.KS': '한화에어로스페이스',
  '064350.KS': '현대로템', '079550.KS': 'LIG디펜스', '047810.KS': '한국항공우주', '272210.KS': '한화시스템', SPCX: '스페이스X', BA: '보잉',
  GE: 'GE 에어로스페이스', HWM: '하우멧', '329180.KS': 'HD현대중공업', '042660.KS': '한화오션', '010140.KS': '삼성중공업', '009540.KS': 'HD한국조선해양',
  '267260.KS': 'HD현대일렉트릭', '298040.KS': '효성중공업', '010120.KS': 'LS ELECTRIC', '062040.KS': '산일전기', '103590.KS': '일진전기',
  '006260.KS': 'LS', '001440.KS': '대한전선', '000500.KS': '가온전선', '034020.KS': '두산에너빌리티', '052690.KS': '한전기술', '000720.KS': '현대건설',
  '277810.KQ': '레인보우로보틱스', '454910.KS': '두산로보틱스', '108490.KQ': '로보티즈', '058610.KQ': '에스피지', CAT: '캐터필러', DE: '디어',
  '241560.KS': '두산밥캣', '267270.KS': 'HD건설기계', HON: '허니웰', EMR: '에머슨', PH: '파커 하니핀', ITW: '일리노이 툴', '028050.KS': '삼성E&A',
  '047040.KS': '대우건설', '006360.KS': 'GS건설', UPS: '유나이티드 파슬', FDX: '페덱스', '086280.KS': '현대글로비스', UNP: '유니언 퍼시픽', CSX: 'CSX',
  NSC: '노퍽 서던', '011200.KS': 'HMM', '028670.KS': '팬오션', '003490.KS': '대한항공', XOM: '엑슨모빌', CVX: '셰브론', TTE: '토탈에너지스',
  COP: '코노코필립스', VLO: '발레로', MPC: '마라톤', PSX: '필립스 66', '010950.KS': 'S-Oil', WMB: '윌리엄스', KMI: '킨더 모건', TRGP: '타르가',
  NEE: '넥스테라', SO: '서던', DUK: '듀크', AEP: '아메리칸 일렉트릭 파워', '015760.KS': '한국전력', NEM: '뉴몬트', AEM: '애그니코 이글', SCCO: '서던 코퍼',
  FCX: '프리포트 맥모란', '005490.KS': 'POSCO홀딩스', '004020.KS': '현대제철', '010130.KS': '고려아연', '051910.KS': 'LG화학', '011170.KS': '롯데케미칼',
  '009830.KS': '한화솔루션', '011780.KS': '금호석유화학', LIN: '린데', SHW: '셔윈 윌리엄스', ECL: '이콜랩', WELL: '웰타워', PLD: '프로로지스', EQIX: '에퀴닉스',
  AMT: '아메리칸 타워', SPG: '사이먼 프로퍼티', WMT: '월마트', COST: '코스트코', TGT: '타깃', TJX: 'TJX', '139480.KS': '이마트', '004170.KS': '신세계',
  '023530.KS': '롯데쇼핑', '282330.KS': 'BGF리테일', KO: '코카콜라', PEP: '펩시코', MNST: '몬스터', MCD: '맥도날드', SBUX: '스타벅스',
  '003230.KS': '삼양식품', '271560.KS': '오리온', '097950.KS': 'CJ제일제당', '004370.KS': '농심', '278470.KS': '에이피알', '090430.KS': '아모레퍼시픽',
  '051900.KS': 'LG생활건강', '192820.KS': '코스맥스', '161890.KS': '한국콜마', PM: '필립모리스', MO: '알트리아', '033780.KS': 'KT&G', NKE: '나이키',
  '383220.KS': 'F&F', '111770.KS': '영원무역', MAR: '메리어트', HLT: '힐튼', RCL: '로열 캐리비안', PG: '프록터앤드갬블', CL: '콜게이트', HD: '홈디포',
  LOW: '로우스', '028260.KS': '삼성물산', '402340.KS': 'SK스퀘어', '034730.KS': 'SK', '003550.KS': 'LG', '000880.KS': '한화',
  '267250.KS': 'HD현대', '443060.KS': 'HD현대마린솔루션', '047050.KS': '포스코인터내셔널', '022100.KS': '포스코DX', '323410.KS': '카카오뱅크',
  '377300.KS': '카카오페이', '086520.KQ': '에코프로',
}

export function themeStocks({ symbols }: CompareTheme): { symbol: string; name: string }[] {
  return symbols.map((symbol) => ({ symbol, name: NAME[symbol] ?? symbol }))
}

export function themeGroupFor(key: string | null): ThemeGroup | null {
  return THEME_GROUPS.find((group) => group.key === key) ?? null
}

/** 테마가 담은 시장 / The markets a theme covers */
export function themeMarket({ symbols }: CompareTheme): string {
  const korean = symbols.filter((symbol) => /\.K[SQ]$/.test(symbol)).length
  if (korean === 0) return MARKET_LABEL.us
  return korean === symbols.length ? MARKET_LABEL.kr : `${MARKET_LABEL.us}과 ${MARKET_LABEL.kr}`
}
