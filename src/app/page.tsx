import Link from 'next/link';
import FestivalBackdrop from '@/components/FestivalBackdrop';

/**
 * 랜딩 · 디자인 시스템 v2.1 (웜페이퍼 · 옐로우 CTA · 노그라디언트 · 이미지 유지)
 * 외부 공유용 첫 화면. "매일 여는 앱 + 비밀보장 매칭" 가치를 전면에.
 */
export default function Home() {
  return (
    <main className="min-h-screen bg-page text-ink">
      {/* 상단 바 */}
      <header className="border-b border-line">
        <div className="container-app h-[64px] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[8px] bg-ink flex items-center justify-center">
              <span className="text-accent font-extrabold text-[14px] leading-none">F</span>
            </div>
            <span className="font-extrabold text-[15px] tracking-[-0.02em]">Festival Hub</span>
          </div>
          <Link href="/login" className="btn-secondary text-[13px] py-2 px-5">로그인</Link>
        </div>
      </header>

      {/* 히어로 */}
      <section className="relative overflow-hidden pt-16 pb-40 text-center">
        <FestivalBackdrop tone="light" image="/hero/festival-landing.webp" />
        <div className="relative container-app">
          <span className="badge badge-warning mb-6 inline-flex">야외행사 매칭 플랫폼</span>
          <h1
            className="font-extrabold tracking-[-0.03em] leading-[1.12] mb-5"
            style={{ fontSize: 'clamp(32px, 6vw, 56px)' }}
          >
            야외행사, <span style={{ color: 'var(--accent-warm)' }}>검증된 파트너</span>와<br />
            믿을 수 있는 주최를 잇다
          </h1>
          <p
            className="text-text-secondary leading-[1.65] mx-auto mb-6"
            style={{ fontSize: 'clamp(15px, 2.2vw, 18px)', maxWidth: '580px', textWrap: 'balance' }}
          >
            입점 파트너는 <b className="text-ink">오늘 날씨·내 창고·맞춤 행사</b>를 매일 확인하고,
            행사 주최는 <b className="text-ink">신청자가 내 행사와 맞는지</b> 한눈에 보고 고릅니다.
            가입·등록 무료, 수수료는 거래가 있을 때만.
          </p>
          <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-success bg-success-bg rounded-pill px-3.5 py-1.5 mb-8">
            🔒 연락처·사업자 정보는 승인 후에만 공개
          </div>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link href="/signup" className="btn-primary">무료로 시작하기</Link>
            <Link href="/tour" className="btn-secondary">시스템 둘러보기</Link>
          </div>
        </div>
      </section>

      {/* 역할 카드 (이미지 유지) */}
      <section className="container-app pb-14">
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}
        >
          <RoleCard
            mark="입"
            title="입점 파트너"
            desc="푸드트럭·음식부스 사업자"
            points={['오늘 날씨·상권 보고 자리 찾기', '손익 시뮬레이터로 순익 예측', '내 창고 재고 관리', '서류 한 번 등록·자동 첨부', '맞춤 행사·마감 알림']}
            image="/hero/card-partner.webp"
            imagePos="left center"
            cta={{ label: '파트너로 시작하기 →', href: '/signup' }}
          />
          <RoleCard
            mark="주"
            title="행사 주최"
            desc="축제·팝업·플리마켓 운영"
            points={['행사 등록·부문별 모집 공고', '신청자 적합도로 매칭 판단', '검증된 파트너 선택·승인', '입점 확인증·정산까지 관리']}
            image="/hero/card-host.webp"
            imagePos="right center"
            cta={{ label: '주최로 시작하기 →', href: '/signup' }}
          />
        </div>
      </section>

      {/* 데일리 홈 미리보기 — 파트너는 매일 엽니다 */}
      <section className="border-t border-line" style={{ background: 'var(--cream, #FFF7DE)' }}>
        <div className="container-app py-14">
          <div className="grid gap-10 items-center" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
            <div>
              <div className="text-[12px] font-extrabold tracking-[0.08em] uppercase text-accent-warm mb-2.5">입점 파트너는 매일 엽니다</div>
              <h2 className="text-[26px] md:text-[28px] font-extrabold tracking-[-0.02em] leading-[1.25] mb-3">
                장사 나가는 아침,<br />제일 먼저 여는 앱
              </h2>
              <p className="text-[14.5px] text-ink-soft leading-[1.65] mb-5" style={{ maxWidth: 440 }}>
                할 일 목록이 아니라, 오늘 필요한 것만. 로그인하면 바로 오늘 날씨, 부족한 재고, 나에게 맞는 행사가 한 화면에 뜹니다.
              </p>
              <ul className="space-y-2.5">
                {[
                  ['🌤️', '오늘 날씨·주말 예보', '나가는 날 판단'],
                  ['📦', '내 창고 재고', '부족분 보충 알림'],
                  ['🎪', '맞춤 행사', '내 지역·업종 먼저'],
                  ['📰', '소식·뉴스레터', '업계 소식 모아보기'],
                ].map(([em, t, d]) => (
                  <li key={t} className="flex items-center gap-2.5 text-[14px] text-ink-soft">
                    <span className="text-[17px] shrink-0">{em}</span>
                    <span><b className="text-ink">{t}</b> — {d}</span>
                  </li>
                ))}
              </ul>
            </div>
            <DailyPreview />
          </div>
        </div>
      </section>

      {/* 주최 흐름 */}
      <section className="container-app py-14">
        <div className="text-center mb-9">
          <div className="text-[12px] font-extrabold tracking-[0.08em] uppercase text-accent-warm mb-2.5">행사 주최는 이렇게 씁니다</div>
          <h2 className="text-[24px] md:text-[28px] font-extrabold tracking-[-0.02em] mb-2.5">접수부터 정산까지, 한 흐름으로</h2>
          <p className="text-[14.5px] text-text-secondary">신청자가 많아도 “내 행사와 맞는 사람”이 바로 보입니다.</p>
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <FlowStep n={1} title="접수" desc="일정·장소·부문별 모집을 손쉽게 등록" />
          <FlowStep n={2} title="매칭 판단" desc="신청자 적합도를 한눈에">
            <div className="flex flex-wrap gap-1 mt-2.5">
              <FitChip tone="ok">✓ 업종</FitChip>
              <FitChip tone="geo">지역 일치</FitChip>
              <FitChip tone="star">★ 4.8</FitChip>
              <FitChip tone="ok">서류검증</FitChip>
            </div>
          </FlowStep>
          <FlowStep n={3} title="선택" desc="검증된 파트너를 바로 선택·승인" />
          <FlowStep n={4} title="후속 관리" desc="입점 확인증 발급·정산까지" />
        </div>
      </section>

      {/* 비밀보장 밴드 (이미지 유지 · 딥차콜) */}
      <section className="container-app pb-14">
        <div className="relative overflow-hidden rounded-card px-7 py-12 md:py-14 text-center" style={{ background: 'linear-gradient(157deg, #2C271D 0%, #241F17 40%, #17140F 100%)' }}>
          <FestivalBackdrop tone="dark" />
          <div className="relative">
            <div className="text-[12px] font-extrabold tracking-[0.08em] uppercase mb-3" style={{ color: 'var(--accent, #FFC800)' }}>왜 믿을 수 있나요</div>
            <h2 className="font-extrabold tracking-[-0.02em] leading-[1.3] mb-3" style={{ fontSize: 'clamp(20px, 3vw, 27px)', color: '#fff', textWrap: 'balance' }}>
              연락처는 승인 후에만. 거래는 플랫폼 안에서.
            </h2>
            <p className="mx-auto mb-6 leading-[1.65]" style={{ fontSize: 'clamp(13.5px, 2vw, 15px)', color: 'rgba(255,255,255,0.8)', maxWidth: 560 }}>
              관리자 검증을 통과한 파트너·행사만 노출됩니다. 서로의 연락처·사업자 정보는 승인 전까지 공개되지 않아, 무분별한 영업 연락 없이 안전하게 매칭됩니다.
            </p>
            <div className="flex gap-2.5 justify-center flex-wrap">
              {['관리자 검증 통과만 노출', '연락처 승인 후 공개', '서류 만료 미리 알림'].map((t) => (
                <span key={t} className="inline-flex items-center gap-2 text-[12.5px] font-semibold rounded-pill px-3.5 py-2" style={{ color: 'rgba(255,255,255,0.9)', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}>
                  <span className="font-extrabold" style={{ color: 'var(--accent, #FFC800)' }}>✓</span>{t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 핵심 기능 */}
      <section className="border-t border-line bg-surface-sunken">
        <div className="container-app py-14">
          <div className="text-center mb-9">
            <div className="text-[12px] font-extrabold tracking-[0.08em] uppercase text-accent-warm mb-2.5">핵심 기능</div>
            <h2 className="text-[24px] md:text-[28px] font-extrabold tracking-[-0.02em]">장사에 필요한 것만, 제대로</h2>
          </div>
          <div
            className="grid gap-x-7 gap-y-8"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}
          >
            <Feature icon="📊" title="손익 시뮬레이터" desc="방문객·객단가만 넣으면 최악·현실·최상 3가지 순익을 즉시 계산합니다." />
            <Feature icon="🌤️" title="7일 날씨·상권 분석" desc="나가는 날 날씨와 자리 반경 1km 상권을 자동으로 보여줍니다." />
            <Feature icon="📄" title="서류 자동 첨부" desc="필수 서류를 한 번 등록하면 신청마다 자동 첨부·우선 노출됩니다." />
            <Feature icon="📦" title="내 창고 재고 관리" desc="품목·입출고를 기록하고 부족분을 보충 알림으로 받습니다." />
            <Feature icon="🔔" title="소식·마감 알림" desc="관심 행사 마감, 서류 만료, 업계 소식을 웹푸시·이메일로." />
            <Feature icon="💸" title="개별 지급 정산" desc="복잡한 결제대행 없이 행사 주최가 파트너에게 직접 지급합니다." />
          </div>
        </div>
      </section>

      {/* 하단 CTA */}
      <section className="container-app py-16 text-center">
        <div className="text-[22px] font-extrabold mb-2">지금 바로 시작해 보세요</div>
        <div className="text-text-secondary mb-6">가입 전 <Link href="/tour" className="text-ink font-semibold underline">시스템 둘러보기</Link>로 주요 화면을 먼저 볼 수 있습니다.</div>
        <Link href="/signup" className="btn-primary">무료로 시작하기</Link>
      </section>

      <footer className="border-t border-line">
        <div className="container-app py-8">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
            <div>
              <div className="font-extrabold text-[14px] text-ink mb-1">Festival Hub</div>
              <div className="text-[12px] text-text-tertiary">야외행사 매칭, 운영 플랫폼</div>
            </div>
            <nav className="flex gap-4 text-[12.5px] font-semibold text-text-secondary">
              <Link href="/terms" className="hover:text-ink">이용약관</Link>
              <Link href="/privacy" className="hover:text-ink">개인정보처리방침</Link>
            </nav>
          </div>
          <div className="mt-5 pt-5 border-t border-line text-[11.5px] leading-[1.75] text-text-tertiary">
            상호: 페스티벌 솔루션협회<br />
            사업자등록번호: 275-17-02274, 통신판매업신고: 제 2023-인천연수구-1156호<br />
            주소: 인천광역시 연수구 센트럴로 313, 비동 25층, 문의: help@festivalhub.co.kr<br />
            <span className="mt-2 inline-block">© 2026 Festival Hub. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

function RoleCard({ mark, title, desc, points, image, imagePos, cta }: {
  mark: string; title: string; desc: string; points: string[];
  image?: string; imagePos?: string; cta?: { label: string; href: string };
}) {
  return (
    <div className="card p-0 h-full overflow-hidden flex flex-col transition-transform hover:-translate-y-1">
      {/* 상단 배너 일러스트 (유지) */}
      <div
        className="relative"
        style={{
          height: 156,
          background: 'var(--bg-surface-sunken,#FDFBF6)',
          backgroundImage: image ? `url("${image}")` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: imagePos || 'center',
        }}
      >
        <div className="absolute inset-x-0 bottom-0 h-10" style={{ background: 'linear-gradient(to bottom, transparent, var(--bg-surface,#fff))' }} />
        <div
          className="absolute left-5 -bottom-5 w-11 h-11 rounded-[12px] flex items-center justify-center font-extrabold text-[15px] text-ink"
          style={{ background: 'var(--warning-bg, #FFF3C4)', boxShadow: '0 3px 10px rgba(20,18,14,0.12)' }}
        >
          {mark}
        </div>
      </div>

      {/* 본문 */}
      <div className="px-6 pt-8 pb-6 flex flex-col flex-1">
        <div className="text-[17px] font-extrabold text-ink">{title}</div>
        <div className="text-[13px] text-text-secondary mt-0.5 mb-4">{desc}</div>
        <ul className="space-y-1.5 mb-5">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-[13px] text-ink-soft">
              <span className="text-success mt-0.5">✓</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
        {cta && (
          <Link href={cta.href} className="btn-secondary w-full text-center text-[13px] py-2.5 mt-auto">{cta.label}</Link>
        )}
      </div>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div>
      <div className="text-[20px] mb-2">{icon}</div>
      <div className="text-[15px] font-extrabold text-ink mb-1">{title}</div>
      <div className="text-[13px] text-text-secondary leading-[1.6]">{desc}</div>
    </div>
  );
}

function FlowStep({ n, title, desc, children }: { n: number; title: string; desc: string; children?: React.ReactNode }) {
  return (
    <div className="card">
      <div className="w-7 h-7 rounded-full bg-ink text-white text-[13px] font-extrabold flex items-center justify-center mb-2.5">{n}</div>
      <div className="text-[15px] font-extrabold text-ink mb-1">{title}</div>
      <div className="text-[12.5px] text-text-secondary leading-[1.5]">{desc}</div>
      {children}
    </div>
  );
}

function FitChip({ tone, children }: { tone: 'ok' | 'geo' | 'star'; children: React.ReactNode }) {
  const cls = { ok: 'bg-success-bg text-success', geo: 'bg-info-bg text-info', star: 'text-accent-deep' }[tone];
  const extra = tone === 'star' ? { background: '#FFF3C4' } : undefined;
  return <span className={`text-[10px] font-extrabold rounded px-1.5 py-0.5 ${cls}`} style={extra}>{children}</span>;
}

/** 데일리 홈 폰 미리보기 (예시 · 온브랜드 목업) */
function DailyPreview() {
  return (
    <div className="mx-auto w-full" style={{ maxWidth: 300 }}>
      <div className="rounded-[24px] border border-line bg-surface p-2.5" style={{ boxShadow: '0 20px 44px -22px rgba(20,18,14,0.4)' }}>
        <div className="rounded-[18px] bg-page p-3">
          {/* 크림 히어로 */}
          <div className="rounded-card border border-line p-3" style={{ background: 'var(--cream, #FFF7DE)' }}>
            <div className="text-[14px] font-extrabold text-ink mb-1.5">안녕하세요, 민지네 분식님</div>
            <div className="flex items-center gap-2 flex-wrap text-[12px]">
              <span className="text-[18px] leading-none">🌤️</span>
              <span className="font-extrabold text-ink">오늘 7°</span>
              <span className="text-[10.5px] font-bold rounded-pill px-2 py-0.5 bg-surface text-success">대기 좋음</span>
              <span className="text-text-secondary text-[11.5px]">주말 토5°/일6°</span>
            </div>
            <div className="flex gap-1.5 mt-2.5 flex-wrap">
              <span className="text-[10.5px] font-semibold text-text-secondary bg-surface border border-line rounded-pill px-2 py-0.5">서류 5/7</span>
              <span className="text-[10.5px] font-semibold text-text-secondary bg-surface border border-line rounded-pill px-2 py-0.5">진행 신청 2건</span>
            </div>
          </div>
          {/* 내 창고 */}
          <div className="flex items-center gap-2.5 rounded-card border border-line bg-surface p-2.5 mt-2.5">
            <span className="text-[18px]">📦</span>
            <div>
              <div className="text-[10px] font-extrabold text-accent-warm">오늘 체크 · 내 창고</div>
              <div className="text-[12px] font-extrabold text-ink">12종 관리 중 <span className="text-danger">· 부족 2종</span></div>
            </div>
          </div>
          {/* 맞춤 행사 */}
          <div className="rounded-card border border-line bg-surface p-2.5 mt-2.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-extrabold rounded px-1.5 py-0.5" style={{ background: 'var(--warn-bg)', color: 'var(--warn)' }}>신청형</span>
              <span className="text-[10px] font-extrabold" style={{ color: 'var(--warn)' }}>D-6</span>
            </div>
            <div className="text-[12px] font-extrabold text-ink mb-1.5">서울숲 플리마켓</div>
            <div className="text-center text-[10.5px] font-extrabold text-ink rounded-input py-1.5" style={{ background: 'var(--accent, #FFC800)' }}>신청하기 →</div>
          </div>
        </div>
      </div>
    </div>
  );
}
