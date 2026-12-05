import Link from 'next/link';

/**
 * 시스템 둘러보기 · 로그인 없이 "어떤 기능을 어떻게 쓰는지"만 소개하는 공개 페이지
 * 실제 화면/데이터를 사실적으로 재현하지 않는다(타사 벤치마킹 방지) · 기능 개념 수준으로만 안내.
 */

type Feature = { icon: string; title: string; what: string; how: string };
type Group = { role: string; mark: string; tone: string; flow: string[]; features: Feature[] };

const GROUPS: Group[] = [
  {
    role: '입점 파트너', mark: '입', tone: '푸드트럭·음식부스 사업자',
    flow: ['가입·서류 등록', '행사 찾기', '신청', '현장 입점'],
    features: [
      { icon: '🏠', title: '데일리 홈', what: '매일 여는 시작 화면', how: '로그인하면 오늘 날씨, 부족한 재고, 나에게 맞는 행사가 한 화면에 모입니다.' },
      { icon: '🎪', title: '행사 찾기', what: '나에게 맞는 자리 탐색', how: '지역·기간·참가비로 걸러 내 업종에 맞는 행사 자리를 찾습니다.' },
      { icon: '📊', title: '손익 시뮬레이터', what: '나가기 전 순익 예측', how: '방문객·객단가만 넣으면 최악·현실·최상 3가지 예상 순익을 계산합니다.' },
      { icon: '✅', title: '자리 적합도 확인', what: '맞는 자리인지 자동 점검', how: '내 차량·전기·조리 조건과 행사 자리 조건을 대조해 부적합을 미리 알려줍니다.' },
      { icon: '📄', title: '사업자 서류 관리', what: '한 번 등록, 자동 첨부', how: '필수 서류를 등록해 두면 신청할 때마다 자동 첨부되고 우선 노출됩니다.' },
      { icon: '📦', title: '내 창고 재고', what: '재고를 한곳에서', how: '품목·입출고를 기록하고 적정 재고 이하면 보충 알림을 받습니다.' },
      { icon: '🔔', title: '관심·마감 알림', what: '놓치지 않게', how: '관심 행사를 저장하고 신청 마감·서류 만료 전에 미리 알림을 받습니다.' },
      { icon: '📰', title: '소식·뉴스레터', what: '업계 소식 모아보기', how: '행사·축제·푸드트럭 소식을 한 곳에서 편하게 확인합니다.' },
    ],
  },
  {
    role: '행사 주최', mark: '주', tone: '축제·팝업·플리마켓 운영',
    flow: ['행사 등록', '신청 접수', '매칭·선택', '입점·정산'],
    features: [
      { icon: '📝', title: '행사 등록·모집', what: '공고를 손쉽게', how: '일정·장소·조건과 부문별 모집(참가비·시설)을 나눠 등록합니다.' },
      { icon: '📍', title: '상권 자동 분석', what: '좋은 입지인지 확인', how: '행사 주소만 입력하면 반경 상권(유동·시설)을 자동으로 보여줍니다.' },
      { icon: '🧭', title: '매칭 심사', what: '맞는 신청자 판단', how: '신청자마다 업종·지역·평가·서류검증·재참여 신호를 한눈에 보고 적합도를 판단합니다.' },
      { icon: '🤝', title: '파트너 선택·승인', what: '검증된 사람만', how: '신호를 확인한 뒤 맞는 파트너를 선택·승인합니다.' },
      { icon: '🎫', title: '입점 확인증', what: '현장 체크인용', how: '승인한 파트너에게 현장 입점 자격 확인증을 발급합니다. (결제·정산과 무관)' },
      { icon: '💸', title: '정산 관리', what: '마무리까지', how: '참가비·수수료·정산 예정액을 요약해 후속 관리를 돕습니다.' },
    ],
  },
];

export default function TourPage() {
  return (
    <main className="min-h-screen bg-page">
      <header className="border-b border-line">
        <div className="container-app flex items-center justify-between py-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[8px] bg-ink flex items-center justify-center">
              <span className="text-accent font-extrabold text-[14px] leading-none">F</span>
            </div>
            <span className="font-extrabold text-[15px] tracking-[-0.02em] text-ink">Festival Hub</span>
          </Link>
          <Link href="/login" className="btn-secondary text-[13px] py-2 px-5">로그인</Link>
        </div>
      </header>

      <section className="container-app pt-14 pb-10 text-center">
        <span className="badge badge-warning mb-5 inline-flex">시스템 둘러보기</span>
        <h1 className="font-extrabold tracking-[-0.03em] leading-[1.15] mb-4" style={{ fontSize: 'clamp(28px, 5vw, 44px)' }}>
          가입 전에, 어떤 기능을<br /><span style={{ color: 'var(--accent-warm)' }}>어떻게 쓰는지</span> 살펴보세요
        </h1>
        <p className="text-text-secondary leading-[1.65] mx-auto" style={{ fontSize: 'clamp(14px, 2vw, 17px)', maxWidth: '540px' }}>
          입점 파트너와 행사 주최, 각 역할이 쓰는 핵심 기능을 소개합니다.
        </p>
      </section>

      <section className="container-app pb-16 space-y-14">
        {GROUPS.map((g) => (
          <div key={g.role}>
            {/* 역할 헤더 */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-[10px] flex items-center justify-center font-extrabold text-[14px] text-ink" style={{ background: 'var(--warning-bg, #FFF3C4)' }}>{g.mark}</div>
              <div>
                <div className="text-[18px] font-extrabold text-ink">{g.role}</div>
                <div className="text-[12px] text-text-tertiary">{g.tone}</div>
              </div>
            </div>

            {/* 이용 흐름 (한 줄 요약) */}
            <div className="flex items-center flex-wrap gap-x-2 gap-y-2 mb-6 rounded-card border border-line bg-surface-sunken px-4 py-3">
              <span className="text-[11px] font-extrabold tracking-[0.04em] uppercase text-accent-warm mr-1">이용 흐름</span>
              {g.flow.map((step, i) => (
                <span key={step} className="flex items-center gap-2">
                  <span className="text-[12.5px] font-bold text-ink bg-surface border border-line rounded-pill px-2.5 py-1">{step}</span>
                  {i < g.flow.length - 1 && <span className="text-text-tertiary font-extrabold">→</span>}
                </span>
              ))}
            </div>

            {/* 기능 카드 */}
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
              {g.features.map((f) => (
                <div key={f.title} className="card h-full flex flex-col">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-9 h-9 rounded-input flex items-center justify-center text-[18px] shrink-0" style={{ background: 'var(--bg-surface-sunken, #FDFBF6)' }}>{f.icon}</div>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-extrabold text-ink leading-tight">{f.title}</div>
                      <div className="text-[12px] font-semibold text-accent-warm">{f.what}</div>
                    </div>
                  </div>
                  <div className="text-[13px] text-text-secondary leading-[1.6]">{f.how}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* 비밀보장 한 줄 */}
      <section className="container-app pb-14">
        <div className="card flex items-center gap-3 justify-center text-center" style={{ background: 'var(--success-bg, #E6F3E8)', borderColor: '#BBD9C0' }}>
          <span className="text-[16px]">🔒</span>
          <span className="text-[13.5px] font-semibold text-success">연락처·사업자 정보는 승인 후에만 공개됩니다. 관리자 검증을 통과한 파트너·행사만 노출돼요.</span>
        </div>
      </section>

      <section className="border-t border-line bg-surface-sunken">
        <div className="container-app py-14 text-center">
          <div className="text-[20px] font-extrabold text-ink mb-2">직접 써보시겠어요?</div>
          <div className="text-text-secondary mb-6">가입·등록은 무료이고, 수수료는 거래가 있을 때만 발생합니다.</div>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link href="/signup" className="btn-primary">무료로 시작하기</Link>
            <Link href="/" className="btn-secondary">← 홈으로</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
