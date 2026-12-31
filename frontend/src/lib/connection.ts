/**
 * 연결 상태 — 화면 전체가 실패할 때 원인을 한 번만 안내하기 위한 판정과 공유 값.
 * Connection state: the verdict and shared value that let a page-wide failure be explained once.
 *
 * 모든 화면이 쓰는 개요 쿼리(`useOverview`)의 오류를 기준으로 셸(`App.tsx`)이 판정하고 context로 내려보낸다.
 * 패널은 이 값이 있으면 조용한 문구만 보이고(`PanelError`, `DataNotice`), 없으면 자기 오류와 재시도를 보인다.
 * The shell (`App.tsx`) judges it from the overview query every screen uses and shares it through context. While it is
 * set, panels keep to a quiet line (`PanelError`, `DataNotice`); otherwise each shows its own error and retry.
 */
import { createContext, useState } from 'react'

import { ApiError } from '../api/client.ts'

export type ConnectionProblem =
  /** 브라우저가 오프라인 / The browser is offline */
  | { kind: 'offline' }
  /** 서버의 응답을 받지 못했거나 읽을 수 없음 — 인증서 오류, 방화벽, 광고 차단, 공용 Wi-Fi 로그인 / No usable response */
  | { kind: 'unreachable' }
  /** 제한 시간 초과 (`GET_TIMEOUT_MS`) / Past the time limit */
  | { kind: 'timeout' }
  /** 서버가 오류로 답함 / The server answered with an error */
  | { kind: 'server'; status: number }

export function connectionProblem(error: Error | null, online: boolean): ConnectionProblem | null {
  if (!online) return { kind: 'offline' }
  if (error === null) return null
  if (error instanceof ApiError) return { kind: 'server', status: error.status }
  return { kind: error.name === 'TimeoutError' ? 'timeout' : 'unreachable' }
}

/**
 * 다시 조회하는 동안에도 마지막 오류를 유지한다. react-query는 한 번도 성공하지 못한 쿼리를 다시 조회할 때 `error`를
 * null로 되돌리므로, 그대로 쓰면 폴링마다 안내가 사라졌다 나타난다.
 * Hold the last error while refetching. react-query resets `error` to null when it refetches a query that never
 * succeeded, so using it directly would make the notice blink on every poll.
 */
export function useHeldError(error: Error | null, isFetching: boolean): Error | null {
  const [held, setHeld] = useState(error)
  if (error !== held && (error !== null || !isFetching)) {
    setHeld(error)
    return error
  }
  return held
}

export interface ShellStatus {
  problem: ConnectionProblem | null
  /** 상태 바가 보이는 기준 시각 — 이와 다른 패널만 자기 시각을 보인다 / The status bar's as-of; only panels that differ show their own */
  asOf?: string
}

export const ShellStatusContext = createContext<ShellStatus>({ problem: null })
