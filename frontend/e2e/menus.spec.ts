/** 종목 찾기, 비교, 글로벌, 캘린더, 포트폴리오 화면의 브라우저 회귀 / Browser regressions for the exploration screens */
import { expect, test, type Page } from '@playwright/test'
import { LISTED, mockApi, type ApiState } from './fixtures.ts'

const states = new WeakMap<Page, ApiState>()
const errors = new WeakMap<Page, string[]>()

test.beforeEach(async ({ page }) => {
  const caught: string[] = []
  errors.set(page, caught)
  page.on('pageerror', error => caught.push(error.message))
  states.set(page, await mockApi(page))
})

test.afterEach(async ({ page }) => {
  expect(errors.get(page), 'uncaught browser errors').toEqual([])
  // 어느 메뉴도 유료 AI를 호출하지 않는다 / None of these menus spends an AI call
  expect(states.get(page)!.aiRequests).toBe(0)
})

/** 토큰 색을 브라우저가 계산한 값으로 / A token's colour as the browser computes it */
function tokenColor(page: Page, token: string): Promise<string> {
  return page.evaluate(name => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = `var(${name})`
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, token)
}

const SCREENS = [
  { menu: '종목 찾기', path: '/screener', title: '종목 찾기', ready: '.screener-table .range-mini' },
  { menu: '비교', path: '/compare', title: '종목 비교', ready: '.set-list' },
  { menu: '글로벌', path: '/global', title: '글로벌 시장', ready: '.asset-row' },
  { menu: '캘린더', path: '/calendar', title: '캘린더', ready: '.agenda-day' },
  { menu: '포트폴리오', path: '/portfolio', title: '포트폴리오', ready: '.holding-form' },
]

for (const { name, width, height } of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'tablet', width: 820, height: 1100 }, { name: 'phone', width: 390, height: 844 }]) {
  test(`every menu opens without horizontal overflow on a ${name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: '주요 화면' })
    // 일곱 메뉴가 스크롤 없이 모두 보인다 / All seven entries are visible without scrolling
    expect(await nav.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
    for (const screen of SCREENS) {
      await nav.getByRole('link', { name: screen.menu, exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`${screen.path}$`))
      await expect(page.getByRole('heading', { level: 1, name: screen.title })).toBeVisible()
      await expect(page.locator(screen.ready).first()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen.path).toBeLessThanOrEqual(0)
      await page.screenshot({ path: testInfo.outputPath(`${name}${screen.path.replace('/', '-')}.png`), fullPage: true })
    }
  })
}

test('the screener hands selected stocks from both markets to the comparison', async ({ page }) => {
  states.get(page)!.distinctCharts = true
  await page.goto('/screener')
  const rows = page.locator('.screener-table tbody tr')
  await expect(rows).toHaveCount(LISTED.us)
  await page.getByRole('button', { name: /^고배당/ }).click()
  const dividend = await rows.count()
  expect(dividend).toBeGreaterThan(0)
  expect(dividend).toBeLessThan(LISTED.us)
  await page.getByRole('button', { name: /^전체/ }).click()
  await page.getByRole('checkbox', { name: '엔비디아 비교에 추가' }).check()
  await page.getByRole('button', { name: '한국', exact: true }).click()
  await page.getByRole('checkbox', { name: '삼성전자 비교에 추가', exact: true }).check()
  await page.getByRole('link', { name: '2종목 비교하기' }).click()

  await expect(page).toHaveURL('/compare?s=NVDA,005930.KS')
  await expect(page.locator('.cmp-line')).toHaveCount(2)
  await page.locator('.cmp-plot').hover({ position: { x: 300, y: 120 } })
  await expect(page.locator('.cmp-tip')).toContainText('삼성전자')
  await page.getByRole('button', { name: '엔비디아 빼기' }).click()
  await expect(page.locator('.cmp-line')).toHaveCount(1)
  await page.goBack()
  await expect(page.locator('.cmp-line')).toHaveCount(2)
})

test('themes narrow by group, stay in the address and fit every width', async ({ page }) => {
  await page.goto('/compare')
  const groups = page.getByRole('group', { name: '테마 묶음 선택' })
  await expect(page.locator('.theme-group')).toHaveCount(9)
  const all = await page.locator('.theme-group .set').count()
  expect(all).toBeGreaterThan(80)
  await groups.getByRole('button', { name: /^한국 그룹/ }).click()
  await expect(page).toHaveURL('/compare?theme=groups')
  await expect(page.locator('.theme-group')).toHaveCount(1)
  await page.getByRole('button', { name: /^삼성그룹/ }).click()
  await expect(page).toHaveURL('/compare?s=005930.KS,207940.KS,028260.KS,032830.KS,006400.KS')
  await expect(page.locator('.cmp-line')).toHaveCount(5)
  await page.goBack()
  await expect(page.locator('.theme-group')).toHaveCount(1)
  await groups.getByRole('button', { name: /^전체/ }).click()
  await expect(page.locator('.theme-group .set')).toHaveCount(all)
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px`).toBeLessThanOrEqual(0)
    // 카드 안의 글자가 잘리지 않는다 / No card clips its text
    expect(await page.locator('.theme-group .set').evaluateAll(nodes => nodes.filter(node => node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight + 1).length), `${width}px`).toBe(0)
  }
})

for (const theme of ['dark', 'light']) {
  test(`five comparison lines keep their labels apart in the ${theme} theme`, async ({ page }, testInfo) => {
    states.get(page)!.distinctCharts = true
    await page.goto('/compare')
    await page.getByRole('button', { name: /^생성형 AI/ }).click()
    await expect(page).toHaveURL('/compare?s=ANT,AMZN,GOOGL,MSFT,META')
    await expect(page.locator('.cmp-line')).toHaveCount(5)
    await expect(page.getByText(/앤트로픽의 가격 자료가 이날부터 있어/)).toBeVisible()
    await page.evaluate(value => { document.documentElement.dataset.theme = value }, theme)
    const labels = await page.locator('.cmp-ends li').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })))
    labels.sort((a, b) => a.top - b.top)
    for (let index = 1; index < labels.length; index++) expect(labels[index].top).toBeGreaterThanOrEqual(labels[index - 1].bottom - 1)
    const strokes = await page.locator('.cmp-line').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).stroke))
    expect(new Set(strokes).size).toBe(5)
    await page.locator('.cmp-plot').hover({ position: { x: 300, y: 120 } })
    await page.screenshot({ path: testInfo.outputPath(`compare-${theme}.png`), fullPage: true })
    for (const width of [820, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px`).toBeLessThanOrEqual(0)
      await page.screenshot({ path: testInfo.outputPath(`compare-${theme}-${width}.png`), fullPage: true })
    }
  })
}

test('the portfolio values holdings, survives a reload and sends nothing', async ({ page }, testInfo) => {
  const sent: string[] = []
  page.on('request', request => { if (request.url().includes('/api/')) sent.push(`${request.method()} ${request.url()}`) })
  await page.goto('/portfolio')
  for (const [query, option, quantity, price] of [['애플', /애플/, '10', '150'], ['ㅅㅅㅈㅈ', /삼성전자/, '100', '60000']] as const) {
    await page.getByRole('combobox', { name: '종목 선택' }).fill(query)
    await page.getByRole('option', { name: option }).first().click()
    await expect(page.getByRole('spinbutton', { name: '보유 수량' })).toBeFocused()
    await page.keyboard.type(quantity)
    await page.getByRole('spinbutton', { name: /평균 단가/ }).fill(price)
    await page.keyboard.press('Enter')
  }
  await expect(page.locator('.holdings-table tbody tr')).toHaveCount(2)
  const total = page.locator('.portfolio-stats .stat').first()
  await expect(total).toContainText('원')
  const before = await total.textContent()
  await page.reload()
  await expect(page.locator('.holdings-table tbody tr')).toHaveCount(2)
  await expect(total).toHaveText(before!)
  expect(sent.every(line => line.startsWith('GET ') && !/60000|quantity/.test(line))).toBe(true)
  // 요약 네 칸은 한 줄이고 손익은 등락 색이다 / The four totals share one row and the gains take the direction colour
  const stats = page.locator('.portfolio-stats .stat')
  expect(new Set(await stats.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top))).size).toBe(1)
  await expect(stats.nth(2).locator('.stat-value')).toHaveCSS('color', await tokenColor(page, '--up'))
  await expect(stats.nth(3).locator('.stat-value')).toHaveCSS('color', await tokenColor(page, '--down'))
  await page.screenshot({ path: testInfo.outputPath('portfolio.png'), fullPage: true })
})

test('phone layouts keep asset names whole and form labels evenly spaced', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/global')
  await expect(page.locator('.asset-row').first()).toBeVisible()
  const cut = await page.locator('.asset-name').evaluateAll(nodes => nodes.filter(node => node.scrollWidth > node.clientWidth).map(node => node.textContent))
  expect(cut).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  const nav = page.getByRole('navigation', { name: '주요 화면' })
  expect(await nav.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)

  await page.goto('/portfolio')
  await expect(page.locator('.holding-form')).toBeVisible()
  const gaps = await page.locator('.holding-stock, .holding-field').evaluateAll(nodes => nodes.map(node => {
    const label = node.querySelector('.field-label')!.getBoundingClientRect()
    return Math.round(node.querySelector('input')!.getBoundingClientRect().top - label.bottom)
  }))
  expect(new Set(gaps).size, gaps.join()).toBe(1)
})

test('the calendar groups the shifted snapshot by date in Seoul', async ({ page }) => {
  await page.goto('/calendar')
  const days = page.locator('.agenda-day')
  await expect(days.first()).toBeVisible()
  const major = await page.locator('.event-row').count()
  await page.getByRole('checkbox', { name: '주요 지표만' }).uncheck()
  expect(await page.locator('.event-row').count()).toBeGreaterThan(major)
  await page.getByRole('button', { name: '실적', exact: true }).click()
  await expect(page.locator('.event-row')).toHaveCount(0)
  await expect(page.locator('.earning').first()).toBeVisible()
})
