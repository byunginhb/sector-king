'use client'

/**
 * 자체 방문 집계 비콘 — 경로가 바뀔 때마다 POST /api/visit 한 번.
 *
 * 쿠키·로컬 스토리지를 쓰지 않는다. 보내는 것은 경로(쿼리 제외), referrer 의 호스트,
 * utm_source/utm_medium, gclid 유무뿐이다. 걸러내기·분류·저장은 전부 서버가 한다.
 */
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

export function VisitTracker() {
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return
    // 자동화 브라우저(Playwright·Selenium 등)와 로컬 개발은 세지 않는다.
    if (navigator.webdriver) return
    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return

    let referrerHost = ''
    try {
      referrerHost = document.referrer ? new URL(document.referrer).host : ''
    } catch {
      // 잘못된 referrer 는 없는 것으로 본다.
    }
    const params = new URLSearchParams(location.search)
    fetch('/api/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        path: pathname,
        referrerHost,
        utmSource: params.get('utm_source')?.slice(0, 100) ?? undefined,
        utmMedium: params.get('utm_medium')?.slice(0, 100) ?? undefined,
        gclid: params.has('gclid'),
      }),
    }).catch(() => {
      // 집계 실패는 사용자 흐름에 영향을 주지 않는다.
    })
  }, [pathname])

  return null
}
