/**
 * 화면 제목 — eyebrow, h1, 한 줄 설명과 오른쪽 조작 영역. 시장 화면과 탐색 화면들이 같은 모양을 쓴다.
 * A page's heading: eyebrow, h1, one line of description and the controls on the right, shared by every workspace page.
 */
import type { ReactNode } from 'react'

export interface PageHeadingProps {
  eyebrow: string
  title: string
  description: string
  children?: ReactNode
}

export function PageHeading({ eyebrow, title, description, children }: PageHeadingProps) {
  return (
    <header className="workspace-heading">
      <div className="workspace-title">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children !== undefined && <div className="workspace-tools">{children}</div>}
    </header>
  )
}
