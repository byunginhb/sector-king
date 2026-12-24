/**
 * /privacy — 개인정보 처리방침.
 *
 * 정적 페이지. 소셜 로그인·이메일 로그인으로 수집되는 최소 정보 고지.
 *
 * 제공자를 추가·제거하면 여기 1·4항을 함께 고친다 — 실제로 받는 항목이
 * 제공자마다 다르므로 목록을 뭉뚱그리면 고지 내용이 사실과 어긋난다.
 */
import { ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { GlobalTopBar } from '@/components/layout/global-top-bar'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://sector-king.com'

export const metadata = {
  title: '개인정보 처리방침',
  description: 'Sector King 개인정보 처리방침.',
  alternates: { canonical: `${BASE_URL}/privacy` },
}

const UPDATED_AT = '2026년 12월 23일'

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <GlobalTopBar subtitle="개인정보 처리방침" />
      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="mb-8">
          <div className="flex items-center gap-2 text-primary mb-2">
            <ShieldCheck className="h-5 w-5" aria-hidden />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Privacy Policy
            </span>
          </div>
          <h1 className="text-2xl font-bold text-foreground">개인정보 처리방침</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            최종 업데이트: {UPDATED_AT}
          </p>
        </div>

        <div className="space-y-8 text-sm leading-relaxed text-foreground">
          <section>
            <h2 className="text-base font-semibold mb-2">1. 수집하는 개인정보 항목</h2>
            <p className="text-muted-foreground">
              Sector King(이하 &quot;서비스&quot;)은 로그인 시 아래 항목을
              수집합니다. 수집 항목은 이용자가 선택한 로그인 수단에 따라
              다릅니다.
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-muted-foreground">
              <li>Google 로그인: 이메일 주소, 프로필 이름, 프로필 이미지</li>
              <li>
                카카오 로그인: 카카오계정 이메일(동의 시), 닉네임, 프로필 이미지
              </li>
              <li>
                네이버 로그인: 네이버 계정 이메일, 이름(미제공 시 별명), 프로필 이미지
              </li>
              <li>이메일 로그인(링크 방식): 이메일 주소</li>
              <li>서비스 이용 기록(문의·제보 내용 등 이용자가 직접 입력한 정보)</li>
            </ul>
            <p className="mt-2 text-muted-foreground">
              비밀번호는 수집하지 않으며, 이메일 로그인은 메일로 전송된 일회용
              링크로만 이루어집니다.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold mb-2">2. 개인정보의 이용 목적</h2>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              <li>회원 식별 및 로그인 상태 유지</li>
              <li>로그인 사용자 대상 기능 제공</li>
              <li>문의·제보에 대한 응대</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold mb-2">3. 개인정보의 보관 및 파기</h2>
            <p className="text-muted-foreground">
              개인정보는 회원 탈퇴 또는 수집·이용 목적 달성 시까지 보관하며, 이후
              지체 없이 파기합니다. 관계 법령에 따라 보존이 필요한 경우 해당 기간
              동안 보관합니다.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold mb-2">4. 개인정보의 제3자 제공 및 처리 위탁</h2>
            <p className="text-muted-foreground">
              서비스는 이용자의 동의 없이 개인정보를 제3자에게 제공하지 않습니다.
              다만 서비스 운영을 위해 다음의 사업자를 통해 데이터를 처리합니다.
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-muted-foreground">
              <li>Google(로그인 인증)</li>
              <li>Kakao(로그인 인증)</li>
              <li>NAVER(로그인 인증)</li>
              <li>Supabase(인증·데이터 저장 인프라, 로그인 메일 발송)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold mb-2">5. 쿠키의 사용</h2>
            <p className="text-muted-foreground">
              서비스는 로그인 세션 유지 및 이용자 환경 설정(통화·테마 등) 저장을
              위해 쿠키와 로컬 스토리지를 사용합니다. 이용자는 브라우저 설정을 통해
              쿠키 저장을 거부할 수 있으나, 이 경우 일부 기능 이용이 제한될 수
              있습니다.
            </p>
            <p className="mt-2 text-muted-foreground">
              서비스 개선을 위해 방문 통계를 집계합니다. Google Analytics는 자체
              쿠키로 이용 현황을 수집하며, 이와 별도로 서비스는 일별 방문자 수,
              페이지별 조회 수, 유입 경로(검색·직접·외부 링크·광고)를 합산한 숫자로만
              자체 저장합니다. 자체 집계에는 쿠키를 쓰지 않고, IP 주소와 브라우저
              정보는 날짜마다 바뀌는 일회성 식별값을 만드는 데만 사용한 뒤 저장하지
              않습니다. 이 식별값은 하루가 지나면 삭제되며 개인을 식별하거나 날짜를
              넘어 추적하는 데 쓸 수 없습니다.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold mb-2">6. 이용자의 권리</h2>
            <p className="text-muted-foreground">
              이용자는 언제든지 자신의 개인정보에 대한 열람·정정·삭제·처리정지를
              요청할 수 있습니다. 요청은{' '}
              <Link href="/contact" className="text-info hover:underline">
                문의 / 제보
              </Link>{' '}
              페이지를 통해 접수합니다.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold mb-2">7. 개인정보 처리방침의 변경</h2>
            <p className="text-muted-foreground">
              본 방침이 변경되는 경우 변경 내용을 본 페이지에 게시합니다.
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
