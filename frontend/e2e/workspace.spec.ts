import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { LISTED, mockApi, OVERVIEW_AT, type ApiState } from './fixtures.ts'

const states = new WeakMap<Page, ApiState>()
const errors = new WeakMap<Page, string[]>()
const quotes = (page: Page) => page.getByRole('region', { name: '시세 모니터', exact: true })
const rows = (page: Page) => quotes(page).locator('tbody tr')

test.beforeEach(async ({ page }) => {
  const caught: string[] = []
  errors.set(page, caught)
  page.on('pageerror', error => caught.push(error.message))
  states.set(page, await mockApi(page))
})

test.afterEach(async ({ page }) => {
  expect(errors.get(page), 'uncaught browser errors').toEqual([])
})

test('Korean filtering, export, reset and persistent density', async ({ page }) => {
  await page.goto('/?market=kr')
  await expect(rows(page)).toHaveCount(LISTED.kr)
  await expect(page.getByRole('button', { name: '한국', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await quotes(page).getByRole('searchbox', { name: '종목 검색' }).fill('ㅅㅅㅈㅈ')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).first()).toContainText('삼성전자')

  const downloadPromise = page.waitForEvent('download')
  await quotes(page).getByRole('button', { name: 'CSV 내보내기' }).click()
  const download = await downloadPromise
  const csv = await readFile((await download.path())!, 'utf8')
  expect(csv.charCodeAt(0)).toBe(0xfeff)
  expect(csv).toContain('005930.KS')
  expect(csv).toContain('KRW')
  expect(csv.trim().split('\r\n')).toHaveLength(2)

  await quotes(page).getByRole('button', { name: '시세 보기 초기화' }).click()
  await expect(rows(page)).toHaveCount(LISTED.kr)
  await quotes(page).getByRole('combobox', { name: '섹터', exact: true }).selectOption('Semiconductor')
  await quotes(page).getByRole('group', { name: '등락 필터' }).getByRole('button', { name: '하락' }).click()
  expect(await rows(page).count()).toBeGreaterThan(0)
  await expect(rows(page).first()).toHaveClass('down')
  await quotes(page).getByRole('button', { name: '시세 보기 초기화' }).click()
  await quotes(page).getByRole('button', { name: '촘촘하게' }).click()
  await page.reload()
  await expect(quotes(page).locator('table')).toHaveClass(/quote-table--compact/)
  await expect(page.getByRole('button', { name: '한국', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('watchlist holds both markets and survives detail/back navigation', async ({ page }) => {
  await page.goto('/')
  await quotes(page).getByRole('button', { name: 'AAPL 관심 추가' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('button', { name: '한국', exact: true }).click()
  await quotes(page).getByRole('button', { name: '005930.KS 관심 추가' }).click()
  await page.getByRole('button', { name: '관심', exact: true }).click()
  await expect(rows(page)).toHaveCount(2)
  await expect(quotes(page)).toContainText('USD')
  await expect(quotes(page)).toContainText('KRW')
  await quotes(page).getByRole('link', { name: '삼성전자', exact: true }).click()
  await expect(page).toHaveURL(/\/stocks\/005930\.KS$/)
  await page.goBack()
  await expect(page.getByRole('button', { name: '관심', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows(page)).toHaveCount(2)
  await page.reload()
  await expect(rows(page)).toHaveCount(2)
})

test('each market exports every company including the final addition', async ({ page }) => {
  for (const [market, lastSymbol, currency] of [['us', 'ANT', 'USD'], ['kr', '004990.KS', 'KRW']] as const) {
    await page.goto(`/?market=${market}`)
    await expect(rows(page)).toHaveCount(LISTED[market])
    const downloadPromise = page.waitForEvent('download')
    await quotes(page).getByRole('button', { name: 'CSV 내보내기' }).click()
    const download = await downloadPromise
    const csv = await readFile((await download.path())!, 'utf8')
    expect(csv.trim().split('\r\n')).toHaveLength(LISTED[market] + 1)
    expect(csv).toContain(lastSymbol)
    expect(csv).toContain(currency)
  }
})

test('added companies are searchable, watchable and available for AI analysis', async ({ page }) => {
  await page.goto('/')
  await quotes(page).getByRole('searchbox', { name: '종목 검색' }).fill('서던 컴퍼니')
  await expect(rows(page)).toHaveCount(1)
  await quotes(page).getByRole('button', { name: 'SO 관심 추가' }).click()
  await page.getByRole('button', { name: '한국', exact: true }).click()
  // 시장이 바뀌면 필터가 초기화되므로 바뀐 표를 확인한 뒤 입력한다 / Filters reset with the market, so type only once the new table is shown
  await expect(rows(page).first()).toContainText('삼성전자')
  await quotes(page).getByRole('searchbox', { name: '종목 검색' }).fill('롯데지주')
  await expect(rows(page)).toHaveCount(1)
  await quotes(page).getByRole('button', { name: '004990.KS 관심 추가' }).click()
  await page.getByRole('button', { name: '관심', exact: true }).click()
  await expect(rows(page)).toHaveCount(2)
  await expect(quotes(page)).toContainText('서던 컴퍼니')
  await expect(quotes(page)).toContainText('롯데지주')

  const search = page.getByRole('combobox', { name: '종목 검색' })
  await search.fill('롯데지주')
  await page.getByRole('listbox', { name: '검색 결과' }).getByRole('option').click()
  await expect(page).toHaveURL(/\/stocks\/004990\.KS$/)
  await expect(page.locator('.price-chart canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'AI 분석', exact: true }).click()
  await expect(page.getByRole('heading', { name: '테스트 분석 결과' })).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(1)
})

test('legacy Korean bookmarks retain watchlists and fire a saved alert only once', async ({ page }) => {
  const oldRequests: string[] = []
  page.on('request', request => {
    if (request.url().includes('/api/stocks/259960.KQ')) oldRequests.push(request.url())
  })
  await page.addInitScript(() => {
    if (localStorage.getItem('stock-monitoring:watchlist') === null) {
      localStorage.setItem('stock-monitoring:watchlist', '["259960.KQ","259960.KS"]')
      localStorage.setItem('stock-monitoring:alerts', JSON.stringify([
        { id: 'legacy-pending', symbol: '259960.KQ', price: 1, direction: 'above', createdAt: 1 },
        { id: 'legacy-fired', symbol: '323410.KQ', price: 1, direction: 'above', createdAt: 1, triggeredAt: 2, triggeredPrice: 2 },
      ]))
    }
  })
  await page.goto('/stocks/259960.KQ')
  await expect(page.locator('.qh').getByRole('button', { name: '259960.KS 관심 해제' })).toBeVisible()
  await expect(page.locator('.toast-link')).toHaveCount(1)
  await expect(page.locator('.toast-link')).toHaveAttribute('href', '/stocks/259960.KS')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('stock-monitoring:alerts')!))
  expect(saved[0]).toMatchObject({ id: 'legacy-pending', symbol: '259960.KS', price: 1 })
  expect(saved[0].triggeredAt).toBeGreaterThan(2)
  expect(saved[1]).toMatchObject({ id: 'legacy-fired', symbol: '323410.KS', triggeredAt: 2, triggeredPrice: 2 })
  await page.reload()
  await expect(page.locator('.qh').getByRole('button', { name: '259960.KS 관심 해제' })).toBeVisible()
  await expect(page.locator('.toast-link')).toHaveCount(0)
  expect(oldRequests).toEqual([])
})

test('failed refresh retains rows; retry and offline state recover', async ({ page }) => {
  await page.goto('/')
  await expect(rows(page)).toHaveCount(LISTED.us)
  states.get(page)!.failedMarkets.add('us')
  await page.getByRole('button', { name: '시장 데이터 새로고침' }).click()
  const notice = quotes(page).getByRole('status', { name: '데이터 갱신 안내' })
  await expect(notice).toBeVisible()
  await expect(rows(page)).toHaveCount(LISTED.us)
  states.get(page)!.failedMarkets.clear()
  await notice.getByRole('button', { name: '다시 시도' }).click()
  await expect(notice).toBeHidden()

  await page.context().setOffline(true)
  await expect(page.getByText('오프라인', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '시장 데이터 새로고침' })).toBeDisabled()
  await expect(rows(page)).toHaveCount(LISTED.us)
  await page.context().setOffline(false)
  await expect(page.getByText('오프라인', { exact: true })).toBeHidden()
})

test('a cold market failure still permits switching to another market', async ({ page }) => {
  states.get(page)!.failedMarkets.add('us')
  await page.goto('/')
  await expect(quotes(page).getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: '한국', exact: true }).click()
  await expect(rows(page)).toHaveCount(LISTED.kr)
  await expect(quotes(page).getByRole('alert')).toBeHidden()
})

test('skip link, command search and IME confirmation work from a non-Korean timezone', async ({ page }) => {
  await page.goto('/?market=kr')
  await expect(rows(page)).toHaveCount(LISTED.kr)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: '본문으로 건너뛰기' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
  await page.keyboard.press('/')
  const search = page.getByRole('combobox', { name: '종목 검색' })
  await expect(search).toBeFocused()
  await search.fill('ㅅㅅㅈㅈ')
  await expect(page.getByRole('listbox', { name: '검색 결과' }).getByRole('option')).toContainText('삼성전자')
  await search.evaluate(input => {
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }))
  })
  await expect(page).toHaveURL(/\?market=kr#main-content$/)
  await search.evaluate(input => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/stocks\/005930\.KS$/)
  // Fixture overview is 01:53 UTC: the status bar must agree with the KST clock even in New York.
  await expect(page.locator('.statusbar')).toContainText('10:53')
})

test('chart periods, data view and AI streaming remain functional', async ({ page }) => {
  await page.goto('/stocks/AAPL')
  await expect(page.locator('.price-chart canvas').first()).toBeVisible()
  await page.getByRole('button', { name: '1Y', exact: true }).click()
  await expect(page.getByRole('button', { name: '1Y', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'RSI', exact: true }).click()
  await expect(page.locator('.chart-pane').filter({ hasText: 'RSI 14' }).locator('canvas').first()).toBeVisible()
  await page.getByRole('button', { name: '표', exact: true }).click()
  await expect(page.locator('.candle-table tbody tr').first()).toBeVisible()
  await page.getByRole('button', { name: '캔들', exact: true }).click()
  await expect(page.locator('.price-chart canvas').first()).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(0)
  await page.getByRole('textbox', { name: 'AI 질문' }).fill('현재 거래량을 설명해 주세요')
  await page.getByRole('button', { name: 'AI 분석', exact: true }).click()
  await expect(page.getByRole('heading', { name: '테스트 분석 결과' })).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(1)
  await expect(page.locator('.ai-question')).toContainText('현재 거래량을 설명해 주세요')
})

test('article menu is actionable and sends one request only on submit', async ({ page }) => {
  await page.goto('/articles')
  await expect(page.getByRole('heading', { level: 1, name: '기사 분석' })).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(0)
  await page.getByRole('textbox', { name: '기사 주소' }).fill('https://example.com/markets/test')
  await page.getByRole('textbox', { name: '기사 제목 (선택)' }).fill('브라우저 검증 기사')
  await page.getByRole('combobox', { name: '기사 언어' }).selectOption('en')
  await page.getByRole('button', { name: '기사 분석 시작' }).click()
  await expect(page.getByRole('heading', { name: '테스트 분석 결과' })).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(1)
  await page.getByRole('link', { name: '← 다른 기사 분석하기' }).click()
  await expect(page.getByRole('textbox', { name: '기사 주소' })).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(1)
})

test('market map sizes tiles by cap, reads out on hover and opens a stock', async ({ page }, testInfo) => {
  await page.goto('/?market=kr')
  const map = page.getByRole('region', { name: '시장 지도 · 한국', exact: true })
  const tiles = map.locator('.map-tile')
  await expect(tiles).toHaveCount(LISTED.kr)
  // 배치가 실제 폭으로 다시 계산되어 지도를 넘지 않는다 / The layout is redone for the real width and stays inside the map
  const { largestShare, outside } = await map.locator('.map').evaluate(node => {
    const box = node.getBoundingClientRect()
    const rects = [...node.querySelectorAll('.map-tile')].map(tile => tile.getBoundingClientRect())
    return {
      largestShare: (rects[0].width * rects[0].height) / (box.width * box.height),
      outside: rects.filter(rect => rect.right > box.right + 1 || rect.bottom > box.bottom + 1).length,
    }
  })
  expect(largestShare).toBeGreaterThan(0.2)
  expect(outside).toBe(0)
  await tiles.first().hover()
  await expect(map.locator('.map-readout')).toContainText('삼성전자')
  await map.screenshot({ path: testInfo.outputPath('market-map-kr.png') })
  await tiles.first().click()
  await expect(page).toHaveURL(/\/stocks\/005930\.KS$/)
})

test('a directly opened article link waits for the reader before spending an AI request', async ({ page }) => {
  await page.goto('/articles?url=https%3A%2F%2Fexample.com%2Fmarkets%2Ftest&title=Shared&language=en')
  const start = page.getByRole('button', { name: 'AI 분석 시작' })
  await expect(start).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(0)
  await start.click()
  await expect(page.getByRole('heading', { name: '테스트 분석 결과' })).toBeVisible()
  expect(states.get(page)!.aiRequests).toBe(1)
  // 새로고침은 요청 표식을 유지한다 (서버 캐시가 답한다) / A refresh keeps the request mark (the server cache answers)
  await page.reload()
  await expect(page.getByRole('heading', { name: '테스트 분석 결과' })).toBeVisible()
})

test('pending Korean search distinguishes loading from no matches', async ({ page }) => {
  let release!: () => void
  const ready = new Promise<void>(resolve => { release = resolve })
  states.get(page)!.waitForMarket = market => market === 'kr' ? ready : Promise.resolve()
  await page.goto('/')
  await expect(rows(page)).toHaveCount(LISTED.us)
  const search = page.getByRole('combobox', { name: '종목 검색' })
  await search.fill('삼성전자')
  try {
    await expect(page.locator('.search-pop').getByRole('status')).toContainText('불러오는 중')
    await expect(page.locator('.search-pop').getByText('일치하는 종목이 없습니다')).toHaveCount(0)
  } finally {
    release()
  }
  await expect(page.getByRole('listbox', { name: '검색 결과' }).getByRole('option')).toContainText('삼성전자')
})

test('a failed saved watch entry offers recovery without claiming it is empty', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('stock-monitoring:watchlist', '["005930.KS"]'))
  states.get(page)!.failedMarkets.add('kr')
  await page.goto('/stocks/AAPL')
  const rail = page.getByRole('complementary', { name: '워치리스트', exact: true })
  await rail.getByRole('button', { name: '관심', exact: true }).click()
  await expect(rail.getByRole('alert')).toBeVisible()
  await expect(rail.getByText('☆를 눌러 관심 종목을 추가하세요')).toHaveCount(0)
  await expect(rail.getByRole('status', { name: '데이터 갱신 안내' })).toHaveCount(0)
  states.get(page)!.failedMarkets.clear()
  await rail.getByRole('button', { name: '다시 시도' }).click()
  await expect(rail.locator('.wl-name')).toHaveText('삼성전자')
})

test('stock and article workflows fit a phone in both themes', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 844 })
  await page.goto('/stocks/AAPL')
  await expect(page.locator('.price-chart canvas').first()).toBeVisible()
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') await page.getByRole('button', { name: '라이트 모드로 전환' }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    await page.screenshot({ path: testInfo.outputPath(`stock-mobile-${theme}.png`), fullPage: true })
  }
  await page.goto('/articles')
  await expect(page.getByRole('textbox', { name: '기사 주소' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.screenshot({ path: testInfo.outputPath('article-mobile-light.png'), fullPage: true })
})

test('a dead connection is explained once and leaves every panel in place', async ({ page }) => {
  states.get(page)!.unreachable = true
  await page.goto('/')
  const notice = page.locator('.connection-notice')
  await expect(notice).toContainText('서버에 연결하지 못했습니다')
  await expect(notice.getByRole('link', { name: '서버 상태 확인' })).toHaveAttribute('href', '/api/health')
  // 같은 원인을 패널마다 되풀이하지 않는다 / The cause is not repeated in each panel
  await expect(page.locator('.error-card')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '다시 시도' })).toHaveCount(1)
  // 실패해도 뉴스 패널은 자기 열을 채운다 / The failed news panel still fills its column
  const [panel, column] = await page.locator('.area-news').evaluate(area => [area.firstElementChild!, area].map(element => element.getBoundingClientRect().width))
  expect(panel).toBeCloseTo(column, 0)

  states.get(page)!.unreachable = false
  await notice.getByRole('button', { name: '다시 시도' }).click()
  await expect(page.locator('.stock-table tbody tr')).toHaveCount(LISTED.us)
  await expect(page.locator('.news-item').first()).toBeVisible()
  await expect(notice).toHaveCount(0)
})

test('the phone quote header aligns, fills its cells and hides keyboard hints', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/stocks/005930.KS')
  await expect(page.locator('.qh-price')).toBeVisible()
  await expect(page.locator('.search-kbd')).toBeHidden()
  const header = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    const cells = [...document.querySelectorAll('.qh-stats > *')].map(cell => cell.getBoundingClientRect())
    const lastRow = cells.filter(cell => cell.top === cells.at(-1)!.top)
    return { price: box('.qh-price').left, name: box('.qh-name').left, right: box('.qh-stats').right, lastRight: lastRow.at(-1)!.right }
  })
  expect(Math.abs(header.price - header.name)).toBeLessThan(2)
  expect(header.right - header.lastRight).toBeLessThan(3)
  // 탭 글자는 칸 가운데, 수익률은 칸 안에 / Tab labels sit centred and returns stay inside their cells
  await page.goto('/')
  const offCentre = await page.locator('.workspace-controls .tab').evaluateAll(tabs => tabs.map(tab => {
    const range = document.createRange()
    range.selectNodeContents(tab)
    const text = range.getBoundingClientRect()
    const box = tab.getBoundingClientRect()
    return Math.abs((text.left + text.right) / 2 - (box.left + box.right) / 2)
  }))
  expect(Math.max(...offCentre)).toBeLessThan(2)
})

test('all five indices are readable at tablet and laptop widths', async ({ page }) => {
  await page.goto('/')
  const strip = page.locator('.strip-indices')
  await expect(strip.locator('.strip-cell')).toHaveCount(5)
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await strip.evaluate(element => element.scrollWidth - element.clientWidth), `${width}px`).toBeLessThanOrEqual(0)
  }
})

test('stock panels within their refresh cycle do not repeat the as-of time', async ({ page }) => {
  // 운영처럼 차트·뉴스·투자자 동향·재무는 시세보다 26분 오래됐다 / As in production, these are 26 minutes older than the quotes
  states.get(page)!.stockAgeMs = 26 * 60_000
  await page.clock.setFixedTime(new Date(OVERVIEW_AT + 60_000))
  await page.goto('/stocks/AAPL')
  await expect(page.locator('.price-chart canvas').first()).toBeVisible()
  await expect(page.locator('.news-item').first()).toBeVisible()
  await expect(page.getByText(/전 기준$/)).toHaveCount(0)
  await expect(page.locator('.statusbar')).toContainText('기준 10:53')

  // 주기를 넘긴 데이터는 자기 시각을 보인다 / Data past its cycle still says so
  await page.clock.setFixedTime(new Date(OVERVIEW_AT + 2 * 60 * 60_000))
  states.get(page)!.stockAgeMs = 90 * 60_000
  await page.reload()
  await expect(page.getByRole('region', { name: '가격 차트' }).getByText('3시간 전 기준')).toBeVisible()
})

test('return figures keep a margin inside their cells', async ({ page }) => {
  await page.goto('/stocks/005930.KS')
  await expect(page.getByRole('region', { name: '기간수익률' }).locator('.stat-value').first()).toBeVisible()
  const margins = await page.getByRole('region', { name: '기간수익률' }).locator('.stat').evaluateAll(cells => cells.map(cell => {
    const range = document.createRange()
    range.selectNodeContents(cell.querySelector('.stat-value')!)
    return cell.getBoundingClientRect().right - range.getBoundingClientRect().right
  }))
  expect(margins).toHaveLength(4)
  expect(Math.min(...margins)).toBeGreaterThanOrEqual(8)
})

test('return figures take the direction colour', async ({ page }) => {
  await page.goto('/stocks/AAPL')
  const figures = page.getByRole('region', { name: '기간수익률' }).locator('.stat-value')
  await expect(figures.first()).toBeVisible()
  const colors = await figures.evaluateAll(nodes => {
    const read = (name: string) => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = `var(${name})`
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    }
    const expected: Record<string, string> = { '▲': read('--up'), '▼': read('--down') }
    return nodes.map(node => ({ text: node.textContent!, color: getComputedStyle(node).color, expected: expected[node.textContent![0]] }))
  })
  const signed = colors.filter(({ expected }) => expected !== undefined)
  expect(signed.length).toBeGreaterThan(0)
  for (const { text, color, expected } of signed) expect(color, text).toBe(expected)
})

test('panel preferences, news filters and themes survive reload', async ({ page }) => {
  await page.goto('/')
  const news = page.getByRole('region', { name: '시장 뉴스', exact: true })
  await news.getByRole('button', { name: '한국어', exact: true }).click()
  await expect(news.locator('.news-item')).toHaveCount(3)
  await news.getByRole('searchbox', { name: '뉴스 검색' }).fill('impossible-match-2026')
  await expect(news.getByText('조건에 맞는 뉴스가 없습니다')).toBeVisible()
  await news.getByRole('button', { name: '뉴스 필터 초기화' }).click()
  await expect(news.locator('.news-item')).toHaveCount(6)
  await news.getByRole('button', { name: '패널 접기' }).click()
  await page.getByRole('button', { name: '라이트 모드로 전환' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(news.getByRole('searchbox', { name: '뉴스 검색' })).toBeHidden()
  await page.getByRole('button', { name: '레이아웃 초기화' }).click()
  await expect(news.getByRole('searchbox', { name: '뉴스 검색' })).toBeVisible()
})

for (const width of [360, 390, 768, 1440]) {
  test(`workspace fits ${width}px in both themes with contained panels`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?market=kr')
    await expect(rows(page)).toHaveCount(LISTED.kr)
    if (width < 600) {
      await expect(quotes(page).getByRole('button', { name: '전체 열 보기' })).toBeVisible()
      await expect(rows(page).first().locator('.cell-symbol')).toBeHidden()
      await quotes(page).getByRole('button', { name: '전체 열 보기' }).click()
      await expect(rows(page).first().locator('.cell-symbol')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await quotes(page).getByRole('button', { name: '핵심 열 보기' }).click()
    }
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') await page.getByRole('button', { name: '라이트 모드로 전환' }).click()
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      const newsBounds = await page.getByRole('region', { name: '시장 뉴스', exact: true }).boundingBox()
      expect(newsBounds?.width).toBeGreaterThan(Math.min(width - 32, 280))
      const list = page.locator('.area-news .news-list')
      const listBox = await list.boundingBox()
      expect(listBox!.height).toBeLessThan(newsBounds!.height)
      await expect(page.locator('.strip-track')).toHaveCSS('animation-name', 'none')
      await page.screenshot({ path: testInfo.outputPath(`workspace-${width}-${theme}.png`), fullPage: true })
    }
  })
}
