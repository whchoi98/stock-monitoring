/**
 * 테마 목록 — 묶음 하나를 고르면 그 묶음만 남는다. 카드를 누르면 그 종목들의 비교가 열린다.
 * The theme list: picking a group narrows it, and a card opens the comparison of its stocks.
 */
import { COMPARE_THEMES, THEME_GROUPS, type ThemeGroup, themeMarket, themeStocks } from '../../lib/compareThemes.ts'

export interface ThemePickerProps {
  /** 고른 묶음, 전체면 null / The chosen group, or null for all */
  group: ThemeGroup | null
  onGroup: (group: ThemeGroup | null) => void
  onPick: (symbols: readonly string[]) => void
}

export function ThemePicker({ group, onGroup, onPick }: ThemePickerProps) {
  const filter = (item: ThemeGroup | null, label: string, count: number) => (
    <button key={label} type="button" className={item === group ? 'preset preset-active' : 'preset'} aria-pressed={item === group} onClick={() => onGroup(item)}>
      {label} <span className="preset-count">{count}</span>
    </button>
  )
  const themesOf = (item: ThemeGroup) => COMPARE_THEMES.filter((theme) => theme.group === item.key)

  return (
    <>
      <div className="presets" role="group" aria-label="테마 묶음 선택">
        {filter(null, '전체', COMPARE_THEMES.length)}
        {THEME_GROUPS.map((item) => filter(item, item.label, themesOf(item).length))}
      </div>
      {(group === null ? THEME_GROUPS : [group]).map((item) => (
        <section key={item.key} className="theme-group" aria-labelledby={`theme-${item.key}`}>
          <h3 id={`theme-${item.key}`}>{item.label}</h3>
          <ul className="set-list">
            {themesOf(item).map((theme) => (
              <li key={theme.label}>
                <button type="button" className="set" onClick={() => onPick(theme.symbols)}>
                  <span className="set-head"><strong>{theme.label}</strong><span className="set-market">{themeMarket(theme)}</span></span>
                  <span>{themeStocks(theme).map((stock) => stock.name).join(', ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
