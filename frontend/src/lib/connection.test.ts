import { describe, expect, it } from 'vitest'

import { ApiError } from '../api/client.ts'
import { connectionProblem } from './connection.ts'

describe('connectionProblem', () => {
  it('오류가 없으면 문제가 없다 / no error means no problem', () => {
    expect(connectionProblem(null, true)).toBeNull()
  })

  it('브라우저가 오프라인이면 오류 유무와 무관하게 offline이다 / offline wins whether or not a request failed', () => {
    expect(connectionProblem(null, false)).toEqual({ kind: 'offline' })
    expect(connectionProblem(new TypeError('Failed to fetch'), false)).toEqual({ kind: 'offline' })
  })

  it('서버가 답한 오류는 HTTP 상태를 전한다 / an answered error carries the HTTP status', () => {
    expect(connectionProblem(new ApiError(502, 'http_502'), true)).toEqual({ kind: 'server', status: 502 })
  })

  it('30초 제한에 걸린 요청은 timeout이다 / a request past the time limit is a timeout', () => {
    expect(connectionProblem(new DOMException('GET request timed out', 'TimeoutError'), true)).toEqual({ kind: 'timeout' })
  })

  it('응답을 받지 못했거나 읽을 수 없으면 unreachable이다 / no response, or an unreadable one, is unreachable', () => {
    expect(connectionProblem(new TypeError('Failed to fetch'), true)).toEqual({ kind: 'unreachable' })
    // 로그인 페이지가 대신 온 공용 Wi-Fi / A captive portal answering with HTML
    expect(connectionProblem(new SyntaxError('Unexpected token <'), true)).toEqual({ kind: 'unreachable' })
  })
})
