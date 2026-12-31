/**
 * 보유 종목 입력 — 종목을 고르고 수량과 평균 단가를 적는다. 이미 있는 종목을 고르면 그 값을 불러와 수정한다.
 * The holding form: pick a stock, then enter quantity and average price. Picking one already held loads it for editing.
 */
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'

import type { Quote } from '../../api/types.ts'
import { formatPrice } from '../../lib/format.ts'
import { type Holding, saveHolding } from '../../lib/portfolioStore.ts'
import { SymbolSearch } from '../common/SymbolSearch.tsx'

export interface HoldingFormProps {
  holdings: readonly Holding[]
  /** 표에서 "수정"을 누른 종목 / The stock whose edit button was pressed */
  editing: Quote | null
  onDone: () => void
}

export function HoldingForm({ holdings, editing, onDone }: HoldingFormProps) {
  const [picked, setPicked] = useState<Quote | null>(null)
  const [quantity, setQuantity] = useState('')
  const [price, setPrice] = useState('')
  const [error, setError] = useState<string | null>(null)
  const quantityInput = useRef<HTMLInputElement>(null)
  const id = useId()

  const choose = (quote: Quote) => {
    const held = holdings.find((item) => item.symbol === quote.symbol)
    setPicked(quote)
    setQuantity(held === undefined ? '' : String(held.quantity))
    setPrice(held === undefined ? '' : String(held.avgPrice))
    setError(null)
  }
  // 표에서 고른 종목을 폼으로 옮긴다 / Bring the stock chosen in the table into the form
  const [loaded, setLoaded] = useState<Quote | null>(null)
  if (editing !== loaded) {
    setLoaded(editing)
    if (editing !== null) choose(editing)
  }
  useEffect(() => {
    if (picked !== null) quantityInput.current?.focus()
  }, [picked])

  const clear = () => {
    setPicked(null)
    setQuantity('')
    setPrice('')
    setError(null)
    onDone()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (picked === null) return setError('종목을 먼저 선택하세요')
    const values = [Number(quantity), Number(price)]
    if (!values.every((value) => Number.isFinite(value) && value > 0)) return setError('수량과 단가에 0보다 큰 숫자를 입력하세요')
    saveHolding({ symbol: picked.symbol, quantity: values[0], avgPrice: values[1] })
    clear()
  }

  const held = picked !== null && holdings.some((item) => item.symbol === picked.symbol)
  return (
    <form className="holding-form" onSubmit={submit} noValidate>
      <div className="holding-stock">
        <span className="field-label">종목</span>
        {picked === null ? (
          <SymbolSearch label="종목 선택" placeholder="심볼 · 종목명 · 초성" onChoose={choose} />
        ) : (
          <span className="holding-picked">
            <strong>{picked.name_ko?.trim() || picked.name}</strong>
            <span>현재가 <span className="mono">{formatPrice(picked.price, picked.currency)}</span></span>
            <button type="button" className="btn btn-ghost" onClick={clear}>취소</button>
          </span>
        )}
      </div>
      <label className="holding-field" htmlFor={`${id}-quantity`}>
        <span className="field-label">보유 수량</span>
        <input
          ref={quantityInput} id={`${id}-quantity`} className="alert-input" type="number" inputMode="decimal" step="any" min="0"
          value={quantity} onChange={(event) => setQuantity(event.target.value)}
        />
      </label>
      <label className="holding-field" htmlFor={`${id}-price`}>
        <span className="field-label">평균 단가{picked !== null && ` (${picked.currency})`}</span>
        <input
          id={`${id}-price`} className="alert-input" type="number" inputMode="decimal" step="any" min="0"
          value={price} onChange={(event) => setPrice(event.target.value)}
        />
      </label>
      <button type="submit" className="btn btn-primary">{held ? '저장' : '추가'}</button>
      {error !== null && <p className="alert-error" role="alert">{error}</p>}
    </form>
  )
}
