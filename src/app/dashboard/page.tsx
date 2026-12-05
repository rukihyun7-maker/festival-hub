'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppNav from '@/components/AppNav';
import Icon from '@/components/Icon';
import WeatherWeek from '@/components/WeatherWeek';
import NewsBanner from '@/components/NewsBanner';
import AnnouncementBanner from '@/components/AnnouncementBanner';
import { fetchDeadlineSoon, fetchMyApplications, fetchMyDocumentSlots, fetchMyProfile, fetchMySales, countVerified, flushPendingBizDoc } from '@/lib/supabase/queries';
import { deadlineLabel, periodLabel, feeLabel, eventType, daysUntil, requiredDocsVerified } from '@/lib/types';
import type { EventRow, ApplicationWithRelations, Profile, SaleWithEvent, DocumentSlot } from '@/lib/types';

/**
 * 홈(대시보드) · Supabase 연동
 * 로그인 사용자 프로필 + 마감 임박 4건 + 내 신청 요약 + 매출 요약
 */
type NextAction = {
  tone: 'danger' | 'warning' | 'info' | 'neutral';
  label: string;
  title: string;
  desc: string;
  cta: string;
  href: string;
};

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [deadlineEvents, setDeadlineEvents] = useState<EventRow[]>([]);
  const [applications, setApplications] = useState<ApplicationWithRelations[]>([]);
  const [sales, setSales] = useState<SaleWithEvent[]>([]);
  const [docSlots, setDocSlots] = useState<DocumentSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await fetchMyProfile();
        if (!cancelled) setProfile(p);
        if (p) {
          // 가입 시 임시 보관한 사업자등록증을 첫 로그인에 업로드(유실 방지 · 이메일 인증 ON 대응)
          if (p.role === 'seller') await flushPendingBizDoc(p.id).catch(() => null);
          const [events, apps, s, docs] = await Promise.all([
            fetchDeadlineSoon(4),
            fetchMyApplications(p.id).catch(() => []),
            fetchMySales(p.id).catch(() => []),
            fetchMyDocumentSlots(p.id).catch(() => []),
          ]);
          if (!cancelled) {
            setDeadlineEvents(events);
            setApplications(apps);
            setSales(s);
            setDocSlots(docs);
          }
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const totalRevenue = sales.reduce((s, r) => s + r.revenue, 0);
  const pendingCount = applications.filter((a) => a.status === 'pending').length;
  const approvedCount = applications.filter((a) => a.status === 'approved').length;
  const verifiedDocsCount = countVerified(docSlots);
  const docsPercent = docSlots.length > 0 ? Math.round((verifiedDocsCount / docSlots.length) * 100) : 0;
  const missingCount = docSlots.filter((s) => s.urgency === 'missing').length;
  const deadlineThisWeek = deadlineEvents.filter((e) => (daysUntil(e.deadline) ?? 99) <= 7).length;
  // 신청형 열람 자격: 필수 서류 6종 검증 완료 (미충족이면 신청형은 잠금 → 정보형만)
  const docsVerified = requiredDocsVerified(docSlots);
  const applyEvents = docsVerified ? deadlineEvents : []; // 미검증엔 신청형 노출 안 함
  // 서류 만료 알림: 만료됨/임박(≤14일) 서류
  const expiryAlerts = docSlots
    .filter((s) => s.urgency === 'expired' || s.urgency === 'expiring')
    .map((s) => ({
      label: s.label,
      expired: s.urgency === 'expired',
      daysLeft: s.doc?.expires_at ? Math.ceil((new Date(s.doc.expires_at).getTime() - Date.now()) / 86400000) : null,
    }));

  // '다음 할 일' — 가장 중요한 단일 액션 하나만 크게 안내(모바일 우선 · 다양한 연령대)
  const nextAction: NextAction | null = loading ? null : (() => {
    if (expiryAlerts.length > 0)
      return { tone: 'danger', label: '서류 갱신 필요', title: `서류 ${expiryAlerts.length}건이 만료됐거나 곧 만료돼요`, desc: '갱신·재검증 전까지 신청 자격이 제한됩니다.', cta: '서류 갱신하기', href: '/seller/documents' };
    if (!docsVerified)
      return { tone: 'warning', label: '서류 등록하기', title: `필수 서류를 등록하면 신청이 열려요${missingCount > 0 ? ` (${missingCount}건 남음)` : ''}`, desc: '한 번 등록하면 행사마다 자동으로 첨부됩니다.', cta: '필수 서류 등록', href: '/seller/documents' };
    if (deadlineThisWeek > 0)
      return { tone: 'warning', label: '마감 임박', title: `이번 주 마감 ${deadlineThisWeek}건, 지금 신청하세요`, desc: '마감 전 서류와 함께 바로 신청할 수 있어요.', cta: '신청할 행사 보기', href: '/events' };
    if (pendingCount > 0)
      return { tone: 'info', label: '승인 대기', title: `신청 ${pendingCount}건이 주최 승인을 기다리고 있어요`, desc: '승인되면 알림으로 알려드릴게요. 새 행사도 둘러보세요.', cta: '행사 더 보기', href: '/events' };
    return { tone: 'neutral', label: '오늘의 추천', title: '급한 일은 없어요. 새 행사를 둘러볼까요?', desc: '관심 지역에 어울리는 행사를 찾아보세요.', cta: '행사 찾기', href: '/events' };
  })();

  return (
    <main className="min-h-screen bg-page">
      <AppNav role="seller" />

      <div className="container-app py-8 md:py-12">
        {/* 공지 배너 (관리자 발행 · 대상별) */}
        <AnnouncementBanner />

        {/* 히어로 · 인사 + '다음 할 일' + 활동 요약 */}
        <section className="animate-fh-up">
          <h1 className="text-[24px] font-extrabold text-ink tracking-[-0.02em] mb-4">
            안녕하세요, {profile?.name ?? '게스트'}님
          </h1>
          {/* 뉴스레터 배너 (이름 ↔ 넛지 사이) */}
          <div className="mb-4"><NewsBanner /></div>

          {/* ① 다음 할 일 — 가장 눈에 띄는 단일 액션 카드 */}
          {nextAction ? (
            <NextActionCard action={nextAction} />
          ) : (
            <div className="card h-[132px] animate-pulse" aria-hidden />
          )}

          {/* ② 내 활동 요약 */}
          <div className="card mt-4">
            <div className="t-sub mb-4">내 활동 요약</div>
            <div className="grid grid-cols-3">
              <Metric label="진행 중 신청" value={loading ? '—' : `${applications.length}건`} sub={`대기 ${pendingCount} · 승인 ${approvedCount}`} />
              <Metric label="누적 매출" value={loading ? '—' : fmtMoney(totalRevenue)} sub={sales.length > 0 ? `${sales.length}회 참여` : '이력 없음'} border />
              <Metric label="서류 검증" value={loading ? '—' : `${verifiedDocsCount}/${docSlots.length || 7}`} sub={docsPercent === 100 ? '완료' : missingCount > 0 ? `${missingCount}건 남음` : '진행 중'} border />
            </div>
          </div>
        </section>

        {/* 내 지역 7일 날씨 (설정 지역 기준) */}
        <section className="mt-6">
          <WeatherWeek defaultRegion={profile?.region} />
        </section>

        {/* 서류 만료 알림 (만료·임박 시에만) */}
        {!loading && expiryAlerts.length > 0 && (
          <section className="mt-6">
            <div className="card" style={{ background: 'var(--danger-bg, #FBEDEA)', borderColor: '#E5B8AE' }}>
              <div className="flex items-start gap-3">
                <span className="text-danger mt-0.5"><Icon name="warn" size={20} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-extrabold text-danger mb-1">서류 만료 알림 · {expiryAlerts.length}건</div>
                  <div className="text-[12.5px] text-text-secondary mb-3">
                    만료된 서류가 있으면 신청 자격이 풀립니다. 갱신 후 다시 검증받으세요.
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {expiryAlerts.map((a) => (
                      <span key={a.label} className={`inline-flex items-center gap-1 text-[12px] px-2 py-1 rounded-input font-semibold ${a.expired ? 'badge-danger' : 'badge-warning'}`}>
                        {a.label} · {a.expired ? '만료됨' : a.daysLeft != null ? `D-${a.daysLeft}` : '임박'}
                      </span>
                    ))}
                  </div>
                  <Link href="/seller/documents" className="btn-primary text-[13px] py-2 px-4 inline-flex">서류 갱신하기 →</Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 핵심 도구 · 파트너 USP (손익 시뮬 · 서류 관리) */}
        <section className="grid gap-3 mt-8" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {/* 손익 시뮬레이터 */}
          <Link
            href="/seller/simulator"
            className="block rounded-card p-6 transition-transform hover:-translate-y-0.5"
            style={{ background: 'var(--ink, #14120E)' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-extrabold tracking-[0.04em]" style={{ color: 'var(--accent, #FFC800)' }}>손익 시뮬레이터</span>
              <span className="text-[16px]" style={{ color: 'var(--accent, #FFC800)' }}>→</span>
            </div>
            <div className="text-[19px] font-extrabold leading-snug mb-2" style={{ color: '#fff' }}>
              이 행사, 나가면 얼마 남을까?
            </div>
            <div className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)' }}>
              방문객·객단가만 넣으면 최악·현실·최상 3가지 순익을 즉시 계산. 나가기 전에 손익분기부터 확인하세요.
            </div>
          </Link>

          {/* 사업자 서류 관리 */}
          <Link href="/seller/documents" className="card card-hover block p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-extrabold tracking-[0.04em] text-accent-warm">사업자 서류 관리</span>
              <span className="text-[16px] text-text-tertiary">→</span>
            </div>
            <div className="text-[19px] font-extrabold leading-snug text-ink mb-2">
              서류·부스 사진 검증 = 신청 자동 첨부
            </div>
            <div className="text-[13px] text-text-secondary leading-relaxed mb-4">
              검증된 파트너만 주최에게 우선 노출됩니다. 한 번 등록하면 신청할 때 행사마다 자동 첨부됩니다.
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 rounded-pill overflow-hidden" style={{ background: 'var(--bg-muted, #F0ECE1)' }}>
                <div className="h-full rounded-pill" style={{ width: `${docsPercent}%`, background: docsPercent === 100 ? 'var(--success, #1D6B2A)' : 'var(--accent, #FFC800)' }} />
              </div>
              <span className="text-[12px] font-extrabold text-ink shrink-0" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {loading ? '—' : `${verifiedDocsCount}/${docSlots.length || 7}`}
              </span>
            </div>
          </Link>
        </section>

        {error && (
          <div className="card mt-8" style={{ borderColor: '#E0DACB' }}>
            <div className="text-[13px] font-bold text-warning mb-1">Supabase 연결 확인 필요</div>
            <div className="text-[12px] text-text-secondary">
              {error} · <code className="bg-muted px-1.5 py-0.5 rounded text-[11px]">SETUP.md</code> 참고
            </div>
          </div>
        )}

        {/* 진행 중 행사 */}
        <section className="mt-12">
          <div className="flex items-end justify-between mb-4">
            <h2 className="t-section">지금 신청받는 행사</h2>
            <Link href="/events" className="text-[13px] font-semibold text-accent-warm hover:text-accent-deep">전체 보기 →</Link>
          </div>
          {loading ? (
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="card">
                  <div className="animate-pulse space-y-3">
                    <div className="h-4 bg-muted rounded w-16" />
                    <div className="h-5 bg-muted rounded w-3/4" />
                    <div className="space-y-2">
                      <div className="h-3 bg-muted rounded" />
                      <div className="h-3 bg-muted rounded w-5/6" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : applyEvents.length === 0 ? (
            <div className="card text-center py-12">
              {!docsVerified ? (
                <>
                  <div className="text-[15px] font-extrabold text-ink mb-1">신청 가능한 행사는 서류 검증 후 열립니다</div>
                  <div className="t-sub mb-4">필수 서류 6종을 관리자 검증까지 마치면 <b>신청형 행사</b>가 표시됩니다.<br />지금도 <b>정보형 행사</b>는 자유롭게 둘러볼 수 있어요.</div>
                  <div className="flex gap-2 justify-center">
                    <Link href="/seller/documents" className="btn-primary text-[13px]">필수 서류 등록 →</Link>
                    <Link href="/events" className="btn-secondary text-[13px]">정보형 행사 보기</Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[14px] font-semibold text-ink mb-1">현재 신청받는 행사가 없습니다</div>
                  <div className="t-sub">알림을 켜두면 새 공고가 뜰 때 안내드립니다</div>
                </>
              )}
            </div>
          ) : (
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
              {applyEvents.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          )}
        </section>

        {/* 서류 알림 */}
        <section className="mt-12">
          <div className="flex items-end justify-between mb-4">
            <h2 className="t-section">필수 서류 검증</h2>
            <Link href="/seller/documents" className="text-[13px] font-semibold text-accent-warm hover:text-accent-deep">
              관리하기 →
            </Link>
          </div>
          <div className="card">
            {docSlots.length === 0 ? (
              <div className="text-[13px] text-text-tertiary text-center py-6">서류 정보가 없습니다</div>
            ) : (
              docSlots.map((s, i) => {
                const daysLeft = s.doc?.expires_at
                  ? Math.ceil((new Date(s.doc.expires_at).getTime() - Date.now()) / 86400000)
                  : null;
                const note = s.urgency === 'expiring' ? `${daysLeft}일 뒤 만료`
                  : s.urgency === 'expired' ? '만료됨'
                  : s.urgency === 'pending' ? '검토 중'
                  : s.urgency === 'rejected' ? '반려'
                  : s.urgency === 'missing' ? '미등록' : undefined;
                return <DocRow key={s.kind} name={s.label} urgency={s.urgency} note={note} isLast={i === docSlots.length - 1} />;
              })
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

/** '다음 할 일' — 가장 눈에 띄는 단일 액션 카드 (색 + 라벨 · 색맹 대비) */
function NextActionCard({ action }: { action: NextAction }) {
  const tone = {
    danger:  { bg: 'var(--danger-bg)',  border: '#E5B8AE', chipBg: '#F6D7D1', chipText: 'var(--danger)',   dot: '#9B2C22' },
    warning: { bg: 'var(--warning-bg)', border: '#E8D27A', chipBg: '#FBE8A5', chipText: 'var(--warning)',  dot: '#7A5B00' },
    info:    { bg: 'var(--info-bg)',    border: '#B9C6EA', chipBg: '#D6E0F7', chipText: 'var(--info)',     dot: '#2B4B9B' },
    neutral: { bg: 'var(--bg-surface)', border: 'var(--line)', chipBg: 'var(--bg-muted)', chipText: 'var(--ink-soft)', dot: '#8F6D00' },
  }[action.tone];
  return (
    <Link
      href={action.href}
      className="card card-hover block"
      style={{ background: tone.bg, borderColor: tone.border }}
    >
      <div className="flex items-center justify-between mb-2.5">
        <span
          className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold px-2.5 py-1 rounded-full"
          style={{ background: tone.chipBg, color: tone.chipText }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: tone.dot }} />
          다음 할 일 · {action.label}
        </span>
      </div>
      <div className="text-[18px] font-extrabold text-ink leading-snug mb-1.5">{action.title}</div>
      <div className="t-sub mb-4" style={{ color: 'var(--text-secondary)' }}>{action.desc}</div>
      <span className="btn-primary w-full">{action.cta} →</span>
    </Link>
  );
}

/** 활동 요약 내 핵심 지표 (큰 숫자 · 스캔용 · 접근성 상향) */
function Metric({ label, value, sub, border }: { label: string; value: string; sub?: string; border?: boolean }) {
  return (
    <div className={`px-2 text-center ${border ? 'border-l border-line-faint' : ''}`}>
      <div className="text-[12.5px] text-text-tertiary mb-1 truncate">{label}</div>
      <div className="text-[23px] font-extrabold text-ink leading-tight tracking-[-0.02em]" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div className="text-[12px] text-text-secondary mt-0.5 truncate">{sub}</div>}
    </div>
  );
}

/** 금액 축약 (₩234만) */
function fmtMoney(v: number): string {
  if (v >= 10000) return `₩${Math.round(v / 10000).toLocaleString()}만`;
  return `₩${v.toLocaleString()}`;
}

function EventCard({ event: e }: { event: EventRow }) {
  const t = eventType(e);
  const d = daysUntil(e.deadline);
  const urgent = d !== null && d <= 3;
  return (
    <Link href={`/events/${e.id}`} className={`card card-hover ${t === 'apply' ? 'card-apply' : 'card-info'} block`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <span className={`badge ${t === 'apply' ? 'badge-warning' : 'badge-info'}`}>{t === 'apply' ? '신청형' : '정보형'}</span>
        <span className={`text-[11px] font-bold ${urgent ? 'text-danger' : t === 'apply' ? 'text-warning' : 'text-info'}`}>{deadlineLabel(e.deadline)}</span>
      </div>
      <div className="t-card mb-3">{e.name}</div>
      <div className="space-y-1.5 text-[13px] text-text-secondary">
        <div className="flex gap-2"><span className="w-10 shrink-0 text-text-tertiary">일정</span><span className="text-ink font-semibold">{periodLabel(e.start_date, e.end_date)}</span></div>
        <div className="flex gap-2"><span className="w-10 shrink-0 text-text-tertiary">장소</span><span className="text-ink font-semibold">{e.region}</span></div>
        <div className="flex gap-2"><span className="w-10 shrink-0 text-text-tertiary">참가비</span><span className="text-ink font-semibold">{feeLabel(e.fee, e.fee_rate)}</span></div>
      </div>
    </Link>
  );
}

function DocRow({ name, urgency, note, isLast }: { name: string; urgency: DocumentSlot['urgency']; note?: string; isLast?: boolean }) {
  const badge = {
    verified: { text: '검증됨', cls: 'badge-success' },
    expiring: { text: '만료 임박', cls: 'badge-warning' },
    pending: { text: '검토 중', cls: 'badge-info' },
    rejected: { text: '반려', cls: 'badge-danger' },
    expired: { text: '만료됨', cls: 'badge-danger' },
    missing: { text: '미등록', cls: '' },
  }[urgency];
  const dot = {
    verified: 'bg-success', expiring: 'bg-warning', expired: 'bg-danger',
    pending: 'bg-info', rejected: 'bg-danger', missing: 'bg-text-tertiary',
  }[urgency];
  return (
    <div className={`flex items-center justify-between py-3 ${!isLast ? 'border-b border-line-faint' : ''}`}>
      <div className="flex items-center gap-3 min-w-0">
        <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
        <span className="text-[14px] font-semibold text-ink truncate">{name}</span>
        {note && <span className="text-[12px] text-text-tertiary hidden md:inline">{note}</span>}
      </div>
      <span className={`badge ${badge.cls}`}>{badge.text}</span>
    </div>
  );
}
