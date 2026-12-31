/**
 * 패널의 첫 조회 실패 — 이 패널만 실패하면 재시도를 주고, 화면 전체가 실패해 셸이 원인을 안내하는 동안에는 문구만 남긴다.
 * A panel's failed first load: a retry when only this panel failed, a quiet line while the shell explains a page-wide failure.
 */
import { use } from 'react'

import { ShellStatusContext } from '../../lib/connection.ts'
import { ErrorCard, type ErrorCardProps } from './ErrorCard.tsx'

export function PanelError({ onRetry, message }: ErrorCardProps) {
  const { problem } = use(ShellStatusContext)
  if (problem === null) return <ErrorCard onRetry={onRetry} message={message} />
  return <p className="empty panel-error">{message}</p>
}
