/**
 * 종목 검색 콤보박스 — 커맨드 바 중앙. `⌘K`/`Ctrl+K`/`/`로 포커스, 타이핑하면 심볼·종목명으로 걸러 보여주고,
 * ↑↓로 고르고 Enter로 종목 화면으로 간다 (터미널의 기본 진입 동작).
 * The symbol-search combobox in the command bar: `⌘K`/`Ctrl+K`/`/` focuses it, typing filters by symbol and name,
 * ↑↓ selects and Enter opens the stock screen — the terminal's primary way in.
 *
 * 유니버스(US 100 + KR 100)는 **포커스한 뒤에만** 가져온다 (`useSymbolUniverse(focused)`) — 대시보드에서는 시세 표가
 * 이미 채운 캐시를 그대로 읽고, 다른 화면에서는 검색을 열기 전까지 요청이 없다. 순위 규칙은 `lib/search.ts`.
 * The universe (US 100 + KR 100) loads **only after focus** (`useSymbolUniverse(focused)`): on the dashboard it reads
 * the cache the quote table already filled, elsewhere nothing is requested until the search opens. Ranking lives in
 * `lib/search.ts`.
 *
 * ARIA 1.2 콤보박스 패턴: 입력이 `combobox`, 목록이 `listbox`, 활성 항목은 `aria-activedescendant`로 가리킨다.
 * ARIA 1.2 combobox pattern: the input is the `combobox`, the list a `listbox`, the active option pointed at by
 * `aria-activedescendant`.
 *
 * `onChoose`를 넘기면 이동하지 않고 고른 종목을 돌려주는 고르기 상자가 된다(비교, 포트폴리오). 전역 단축키는 상단 검색만 받는다.
 * With `onChoose` it becomes a picker that hands the stock over instead of navigating (comparison, portfolio); only the
 * top bar's search answers the global shortcuts.
 */
import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useSymbolUniverse } from '../../api/queries.ts'
import type { Quote } from '../../api/types.ts'
import { MARKET_LABEL } from '../../lib/markets.ts'
import { searchSymbols } from '../../lib/search.ts'

/** 이미 글을 치는 중인 대상 — 그 안에서 `/`는 검색 단축키가 아니다 / A target already taking text; `/` there is not our shortcut */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export interface SymbolSearchProps {
  label?: string
  placeholder?: string
  /** 제안하지 않을 심볼 / Symbols not to offer */
  exclude?: readonly string[]
  onChoose?: (quote: Quote) => void
}

const NONE: readonly string[] = []

export function SymbolSearch({
  label = '종목 검색', placeholder = '종목 검색 · 심볼 · 종목명 · 초성', exclude = NONE, onChoose,
}: SymbolSearchProps) {
  const picker = onChoose !== undefined
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const composing = useRef(false)
  const listId = useId()
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const { quotes, isLoading, isFetching, error } = useSymbolUniverse(focused)
  const results = useMemo(
    () => searchSymbols(quotes.filter((quote) => !exclude.includes(quote.symbol)), query),
    [quotes, query, exclude],
  )

  const expanded = focused && query.trim() !== ''
  // 결과가 줄어들어도 활성 인덱스가 범위를 벗어나지 않게 한다 / Keep the active index inside a shrinking result set
  const active = expanded && results.length > 0 ? Math.min(activeIndex, results.length - 1) : -1
  const optionId = (index: number) => `${listId}-opt-${index}`

  /*
   * 전역 단축키 — `⌘K`/`Ctrl+K`는 어디서나, `/`는 다른 입력에 글을 치는 중이 아닐 때만.
   * Global shortcuts: `⌘K`/`Ctrl+K` anywhere, `/` only when not already typing into another field.
   */
  useEffect(() => {
    if (picker) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return
      const isK = (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k'
      const isSlash =
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTypingTarget(event.target)
      if (!isK && !isSlash) return
      event.preventDefault()
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [picker])

  const choose = (quote: Quote) => {
    setQuery('')
    setActiveIndex(0)
    // 고르기 상자는 이어서 더 고를 수 있게 포커스를 유지한다 / A picker keeps focus so the next stock can follow
    if (onChoose !== undefined) return onChoose(quote)
    inputRef.current?.blur()
    // 시세 표의 행 이동과 같은 경로 형식 / The same path shape as the quote table's row navigation
    navigate(`/stocks/${quote.symbol}`)
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    // 한글 확정 키는 IME의 소유다. Safari의 229 경로도 포함한다.
    // Composition confirmation belongs to the IME, including Safari's legacy 229 event.
    if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (results.length === 0) return
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((results.length + Math.max(active, 0) + step) % results.length)
      return
    }
    if (event.key === 'Enter') {
      const chosen = active >= 0 ? results[active] : undefined
      if (chosen !== undefined) {
        event.preventDefault()
        choose(chosen)
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      // 첫 Esc는 입력을 지우고, 빈 상태의 Esc는 포커스를 놓는다 / The first Esc clears, a second (empty) Esc leaves
      if (query !== '') setQuery('')
      else inputRef.current?.blur()
    }
  }

  return (
    <div className={picker ? 'search search-picker' : 'search'}>
      <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" strokeLinecap="round" />
      </svg>
      <input
        ref={inputRef}
        className="search-input"
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? optionId(active) : undefined}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActiveIndex(0)
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onCompositionStart={() => { composing.current = true }}
        onCompositionEnd={() => { composing.current = false }}
        onKeyDown={onKeyDown}
      />
      {!focused && !picker && (
        <kbd className="search-kbd" aria-hidden="true">
          ⌘K
        </kbd>
      )}
      {expanded && (
        /*
         * 옵션을 누르는 mousedown이 입력의 blur를 먼저 일으켜 목록이 사라지는 것을 막는다 — 기본 동작(포커스 이동)을
         * 취소하면 클릭이 끝까지 도달한다.
         * A mousedown on an option would blur the input and unmount the list before the click lands; cancelling the
         * default (focus move) lets the click complete.
         */
        <div className="search-pop" onMouseDown={(event) => event.preventDefault()}>
          <ul id={listId} role="listbox" aria-label="검색 결과" className="search-list">
            {results.map((quote, index) => (
              <li
                key={quote.symbol}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                className="search-option"
                onClick={() => choose(quote)}
                onMouseMove={() => setActiveIndex(index)}
              >
                <span className="search-symbol mono">{quote.symbol}</span>
                {/* 한글 종목명이 있으면 앞에, 영문은 보조로 / The Korean name leads when present, the Latin name follows */}
                <span className="search-name">
                  {quote.name_ko != null && quote.name_ko !== quote.name ? (
                    <>
                      {quote.name_ko} <span className="search-name-en">{quote.name}</span>
                    </>
                  ) : (
                    quote.name
                  )}
                </span>
                <span className="search-market badge">{MARKET_LABEL[quote.market]}</span>
              </li>
            ))}
          </ul>
          {results.length === 0 && (
            <p className="search-empty" role="status">
              {isLoading || isFetching
                ? '종목 목록을 불러오는 중…'
                : error !== null
                  ? '종목 목록을 불러오지 못했습니다. 연결 후 다시 검색해 주세요.'
                  : '일치하는 종목이 없습니다'}
            </p>
          )}
          {results.length > 0 && error !== null && (
            <p className="search-empty" role="status">일부 시장을 불러오지 못했습니다. 확인된 종목을 표시합니다.</p>
          )}
        </div>
      )}
    </div>
  )
}
