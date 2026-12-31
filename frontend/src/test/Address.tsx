import { useLocation } from 'react-router-dom'

/** 현재 주소를 테스트가 읽을 수 있게 내보인다 / Exposes the current address to tests */
export function Address() {
  const { pathname, search } = useLocation()
  return <output aria-label="현재 주소">{pathname + search}</output>
}
