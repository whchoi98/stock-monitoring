import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ShellStatusContext } from '../../lib/connection.ts'
import { ConnectionNotice } from './ConnectionNotice.tsx'
import { DataNotice } from './DataNotice.tsx'
import { PanelError } from './PanelError.tsx'

const idle = { hasData: false, retrying: false, onRetry: () => {} }

describe('ConnectionNotice', () => {
  it('문제가 없으면 그리지 않는다 / renders nothing without a problem', () => {
    const { container } = render(<ConnectionNotice problem={null} {...idle} />)
    expect(container.innerHTML).toBe('')
  })

  it('서버에 닿지 못하면 확인할 것과 상태 주소를 알린다 / an unreachable server says what to check and links the status address', () => {
    render(<ConnectionNotice problem={{ kind: 'unreachable' }} {...idle} />)
    const notice = screen.getByRole('alert')
    expect(notice.textContent).toContain('서버에 연결하지 못했습니다')
    expect(notice.textContent).toContain('VPN')
    expect(screen.getByRole('link', { name: '서버 상태 확인' }).getAttribute('href')).toBe('/api/health')
  })

  it('원인마다 다른 문구를 쓴다 / each cause has its own wording', () => {
    const { rerender } = render(<ConnectionNotice problem={{ kind: 'server', status: 502 }} {...idle} />)
    expect(screen.getByRole('alert').textContent).toContain('HTTP 502')
    rerender(<ConnectionNotice problem={{ kind: 'timeout' }} {...idle} />)
    expect(screen.getByRole('alert').textContent).toContain('30초')
    rerender(<ConnectionNotice problem={{ kind: 'offline' }} {...idle} />)
    expect(screen.getByRole('alert').textContent).toContain('인터넷 연결이 끊겼습니다')
    // 오프라인에서는 누를 것이 없다 — 연결되면 react-query가 알아서 다시 조회한다 / Offline has nothing to press; reconnecting refetches
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('받아 둔 데이터가 있으면 그것을 표시 중이라고 알린다 / says when older data is on screen', () => {
    render(<ConnectionNotice problem={{ kind: 'unreachable' }} {...idle} hasData />)
    expect(screen.getByRole('alert').textContent).toContain('마지막으로 받은 데이터')
  })

  it('다시 시도는 한 번에 하나만 / one retry at a time', () => {
    const onRetry = vi.fn()
    const { rerender } = render(<ConnectionNotice problem={{ kind: 'unreachable' }} {...idle} onRetry={onRetry} />)
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    rerender(<ConnectionNotice problem={{ kind: 'unreachable' }} {...idle} onRetry={onRetry} retrying />)
    expect((screen.getByRole('button', { name: '확인 중' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('패널 오류 / panel errors', () => {
  it('셸이 원인을 안내하는 동안 패널은 조용한 문구만 보인다 / while the shell explains the cause a panel stays quiet', () => {
    render(
      <ShellStatusContext value={{ problem: { kind: 'unreachable' } }}>
        <PanelError onRetry={vi.fn()} message="뉴스를 불러오지 못했습니다" />
        <DataNotice error={new Error('down')} onRetry={vi.fn()} />
      </ShellStatusContext>,
    )
    expect(screen.getByText('뉴스를 불러오지 못했습니다')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('status', { name: '데이터 갱신 안내' })).toBeNull()
  })

  it('한 패널만 실패하면 그 자리에서 다시 시도한다 / a lone failure offers its own retry', () => {
    const onRetry = vi.fn()
    render(<PanelError onRetry={onRetry} message="뉴스를 불러오지 못했습니다" />)
    expect(screen.getByRole('alert').textContent).toContain('뉴스를 불러오지 못했습니다')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
