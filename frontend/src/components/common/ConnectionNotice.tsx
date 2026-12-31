/**
 * 연결 안내 — 화면의 데이터가 통째로 실패할 때 원인과 확인할 것을 본문 위에 한 번만 알린다.
 * The connection notice: when a page's data fails as a whole, the cause and what to check appear once above the content.
 */
import { GET_TIMEOUT_MS } from '../../api/client.ts'
import { QUOTE_POLL_MS } from '../../api/queries.ts'
import type { ConnectionProblem } from '../../lib/connection.ts'

export interface ConnectionNoticeProps {
  problem: ConnectionProblem | null
  /** 이전에 받은 데이터가 화면에 있는지 / Whether earlier data is still on screen */
  hasData: boolean
  retrying: boolean
  onRetry: () => void
}

function explain(problem: ConnectionProblem): { title: string; detail: string } {
  switch (problem.kind) {
    case 'offline':
      return { title: '인터넷 연결이 끊겼습니다', detail: '다시 연결되면 자동으로 갱신합니다.' }
    case 'timeout':
      return { title: `서버 응답이 ${GET_TIMEOUT_MS / 1000}초 안에 오지 않았습니다`, detail: '네트워크가 느리거나 서버가 바쁜 상태입니다. 잠시 후 다시 시도해 주세요.' }
    case 'server':
      return {
        title: `서버가 오류를 반환했습니다 (HTTP ${problem.status})`,
        detail: `서버 쪽 문제입니다. ${QUOTE_POLL_MS / 1000}초마다 자동으로 다시 시도합니다.`,
      }
    case 'unreachable':
      return {
        title: '서버에 연결하지 못했습니다',
        detail: 'VPN, 방화벽, 광고 차단 확장 프로그램이 이 주소를 막는지 확인해 주세요. 서버 상태 확인을 눌러 인증서 경고나 차단 화면이 나오면 그 내용이 원인입니다.',
      }
  }
}

export function ConnectionNotice({ problem, hasData, retrying, onRetry }: ConnectionNoticeProps) {
  if (problem === null) return null
  const { title, detail } = explain(problem)
  return (
    <div className="data-notice connection-notice" role="alert">
      <span className="data-notice-mark" aria-hidden="true">!</span>
      <div className="connection-text">
        <strong>{title}</strong>
        <p>
          {detail}
          {hasData && ' 마지막으로 받은 데이터를 표시하고 있습니다.'}
        </p>
      </div>
      {problem.kind !== 'offline' && (
        <div className="connection-actions">
          {/* 서비스 워커가 `/api/`를 다루지 않으므로 이 주소는 항상 네트워크의 실제 상태를 보인다 / The service worker skips `/api/`, so this always shows the real network state */}
          <a className="btn" href="/api/health" target="_blank" rel="noreferrer">서버 상태 확인</a>
          <button type="button" className="btn btn-primary" disabled={retrying} onClick={onRetry}>
            {retrying ? '확인 중' : '다시 시도'}
          </button>
        </div>
      )}
    </div>
  )
}
