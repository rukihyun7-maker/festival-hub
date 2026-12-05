'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppNav from '@/components/AppNav';
import Icon from '@/components/Icon';
import WeatherWeek from '@/components/WeatherWeek';
import NewsBanner from '@/components/NewsBanner';
import AnnouncementBanner from '@/components/AnnouncementBanner';
import { fetchDeadlineSoon, fetchMyApplications, fetchMyDocumentSlots, fetchMyProfile, fetchMySales, fetchInventoryItems, countVerified, flushPendingBizDoc } from '@/lib/supabase/queries';
import { deadlineLabel, periodLabel, feeLabel, eventType, daysUntil, requiredDocsVerified, needsReorder } from '@/lib/types';
import type { EventRow, ApplicationWithRelations, Profile, SaleWithEvent, DocumentSlot, InventoryItem } from '@/lib/types';

/**
 * 홈(데일리 홈) · Supabase 연동
 * 입점 파트너가 매일 열어 보는 면: 오늘 날씨 → 내 재고 → 접수 가능한 맞춤 행사 → 소식.
 * 긴 '할 일' 나열 대신 조용한 상태 줄로 요약하고, 만료 등 급한 건만 크게 알린다.
 */
export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [deadlineEvents, setDeadlineEvents] = useState<EventRow[]>([]);
  const [applications, setApplications] = useState<ApplicationWithRelations[]>([]);
  const [sales, setSales] = useState<SaleWithEvent[]>([]);
  const [docSlots, setDocSlots] = useState<DocumentSlot[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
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
          const [events, apps, s, docs, inv] = await Promise.all([
            fetchDeadlineSoon(4),
            fetchMyApplications(p.id).catch(() => []),
            fetchMySales(p.id).catch(() => []),
            fetchMyDocumentSlots(p.id).catch(() => []),
            fetchInventoryItems(p.id).catch(() => []),
          ]);
          if (!cancelled) {
            setDeadlineEvents(events);
            setApplications(apps);
            setSales(s);
            setDocSlots(docs);
            setInventory(inv);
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

  const pendingCount = applications.filter((a) => a.status === 'pending').length;
  const verifiedDocsCount = countVerified(docSlots);
  const docsTotal = docSlots.length || 7;
  const missingCount = docSlots.filter((s) => s.urgency === 'missing').length;
  // 신청형 열람 자격: 필수 서류 6종 검증 완료 (미충족이면 신청형은 잠금 → 정보형만)
  const docsVerified = requiredDocsVerified(docSlots);
  const applyEvents = docsVerified ? deadlineEvents : []; // 미검증엔 신청형 노출 안 함
  // 재고 요약: 관리 품목 수 · 적정재고 이하(부족) 품목 수
  const invTotal = inventory.length;
  const invLow = inventory.filter((it) => needsReorder(it)).length;
  // 서류 만료 알림: 만료됨/임박(≤14일) 서류 — 유일하게 크게 알리는 급한 건
  const expiryAlerts = docSlots
    .filter((s) => s.urgency === 'expired' || s.urgency === 'expiring')
    .map((s) => ({
      label: s.label,
      expired: s.urgency === 'expired',
      daysLeft: s.doc?.expires_at ? Math.ceil((new Date(s.doc.expires_at).getTime() - Date.now()) / 86400000) : null,
    }));

  const bigEvent = applyEvents[0];
  const restEvents = applyEvents.slice(1, 4);

  return (
    <main className="min-h-screen bg-page">
      <AppNav role="seller" />

      <div className="container-app py-8 md:py-12">
        {/* 공지 배너 (관리자 발행 · 대상별) */}
        <AnnouncementBanner />

        {/* ① 인사 + 오늘 날씨 (크림 히어로) */}
        <section className="animate-fh-up">
          <div
            className="rounded-card p-5 md:p-6 border"
            style={{ background: 'var(--cream, #FFF7DE)', borderColor: 'var(--line, #E7E2D6)' }}
          >
            <h1 className="text-[22px] md:text-[24px] font-extrabold text-ink tracking-[-0.02em] mb-3">
              안녕하세요, {profile?.name ?? '게스트'}님
            </h1>
            {/* 오늘 날씨 한 줄 밴드(+주간예보 펼치기) */}
            <WeatherWeek defaultRegion={profile?.region} variant="compact" />
          </div>

          {/* ② 조용한 상태 줄 — 서류·신청 요약(스캔용, 넛지 아님) */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href="/seller/documents" className="status-chip">
              <span className={`w-1.5 h-1.5 rounded-full ${docsVerified ? 'bg-success' : 'bg-warning'}`} />
              서류 {loading ? '—' : `${verifiedDocsCount}/${docsTotal}`} 검증
            </Link>
            <Link href="/seller/applications" className="status-chip">
              <span className="w-1.5 h-1.5 rounded-full bg-info" />
              진행 신청 {loading ? '—' : `${applications.length}건`}
              {pendingCount > 0 && <span className="text-text-tertiary">· 대기 {pendingCount}</span>}
            </Link>
            <Link href="/seller" className="text-[12.5px] font-semibold text-accent-warm hover:text-accent-deep ml-auto">
              내 현황 →
            </Link>
          </div>
        </section>

        {/* 서류 만료 알림 (만료·임박 시에만 크게) */}
        {!loading && expiryAlerts.length > 0 && (
          <section className="mt-5">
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

        {/* ③ 오늘 체크 — 내 창고 재고 */}
        <section className="mt-5">
          <InventoryCard loading={loading} total={invTotal} low={invLow} />
        </section>

        {/* ④ 접수 가능한 맞춤 행사 */}
        <section className="mt-8">
          <div className="flex items-end justify-between mb-1">
            <h2 className="t-section">접수 가능한 맞춤 행사</h2>
            <Link href="/events" className="text-[13px] font-semibold text-accent-warm hover:text-accent-deep">전체 보기 →</Link>
          </div>
          <div className="t-sub mb-4">
            {profile?.region ? `${profile.region} 기준` : '관심 지역 기준'} · 내 업종에 맞는 행사를 먼저 보여드려요
          </div>

          {loading ? (
            <div className="card animate-pulse h-[168px]" aria-hidden />
          ) : !docsVerified ? (
            <div className="card text-center py-12">
              <div className="text-[15px] font-extrabold text-ink mb-1">신청 가능한 행사는 서류 검증 후 열립니다</div>
              <div className="t-sub mb-4">필수 서류 6종을 관리자 검증까지 마치면 <b>신청형 행사</b>가 표시됩니다.<br />지금도 <b>정보형 행사</b>는 자유롭게 둘러볼 수 있어요.</div>
              <div className="flex gap-2 justify-center">
                <Link href="/seller/documents" className="btn-primary text-[13px]">필수 서류 등록 →</Link>
                <Link href="/events" className="btn-secondary text-[13px]">정보형 행사 보기</Link>
              </div>
            </div>
          ) : !bigEvent ? (
            <div className="card text-center py-12">
              <div className="text-[14px] font-semibold text-ink mb-1">지금 신청받는 행사가 없습니다</div>
              <div className="t-sub">알림을 켜두면 새 공고가 뜰 때 안내드립니다</div>
            </div>
          ) : (
            <div className="space-y-3">
              <BigEventCard event={bigEvent} />
              {restEvents.length > 0 && (
                <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
                  {restEvents.map((e) => <EventMini key={e.id} event={e} />)}
                </div>
              )}
            </div>
          )}
        </section>

        {/* ⑤ 소식 · 뉴스레터 */}
        <section className="mt-8">
          <NewsBanner />
        </section>

        {/* 파트너 도구 · 손익 시뮬 · 서류 관리 (상시 접근) */}
        <section className="grid gap-3 mt-8" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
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
                <div className="h-full rounded-pill" style={{ width: `${docsTotal > 0 ? Math.round((verifiedDocsCount / docsTotal) * 100) : 0}%`, background: verifiedDocsCount >= docsTotal ? 'var(--success, #1D6B2A)' : 'var(--accent, #FFC800)' }} />
              </div>
              <span className="text-[12px] font-extrabold text-ink shrink-0" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {loading ? '—' : `${verifiedDocsCount}/${docsTotal}`}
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

        {/* 필수 서류 검증 (상세) */}
        <section className="mt-8">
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

/** 오늘 체크 · 내 창고 재고 요약 (부족분을 색+텍스트로 병기) */
function InventoryCard({ loading, total, low }: { loading: boolean; total: number; low: number }) {
  return (
    <Link href="/seller/inventory" className="card card-hover block">
      <div className="flex items-center gap-3">
        <span className="text-[26px] leading-none shrink-0" aria-hidden>📦</span>
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-bold text-accent-warm mb-0.5">오늘 체크 · 내 창고</div>
          {loading ? (
            <div className="text-[15px] font-extrabold text-text-tertiary">재고 불러오는 중…</div>
          ) : total === 0 ? (
            <div className="text-[15px] font-extrabold text-ink">
              아직 등록한 재고가 없어요 <span className="text-[13px] font-semibold text-text-secondary">· 품목을 등록해보세요</span>
            </div>
          ) : (
            <div className="text-[15px] font-extrabold text-ink">
              {total}종 관리 중
              {low > 0 ? (
                <span className="text-danger"> · 부족 {low}종 보충 필요</span>
              ) : (
                <span className="text-success text-[13px] font-semibold"> · 재고 넉넉</span>
              )}
            </div>
          )}
        </div>
        <span className="text-[18px] text-text-tertiary shrink-0">→</span>
      </div>
    </Link>
  );
}

/** 맞춤 행사 1순위 — 크게 (신청하기 CTA) */
function BigEventCard({ event: e }: { event: EventRow }) {
  const t = eventType(e);
  const d = daysUntil(e.deadline);
  const urgent = d !== null && d <= 3;
  return (
    <Link href={`/events/${e.id}`} className={`card card-hover ${t === 'apply' ? 'card-apply' : 'card-info'} block`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <span className={`badge ${t === 'apply' ? 'badge-warning' : 'badge-info'}`}>{t === 'apply' ? '신청형' : '정보형'}</span>
        <span className={`text-[13px] font-bold ${urgent ? 'text-danger' : t === 'apply' ? 'text-warning' : 'text-info'}`}>{deadlineLabel(e.deadline)}</span>
      </div>
      <div className="text-[19px] font-extrabold text-ink leading-snug tracking-[-0.01em] mb-3">{e.name}</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[14px] text-text-secondary mb-4">
        <div className="flex gap-2"><span className="w-10 shrink-0 text-text-tertiary">일정</span><span className="text-ink font-semibold">{periodLabel(e.start_date, e.end_date)}</span></div>
        <div className="flex gap-2"><span className="w-10 shrink-0 text-text-tertiary">장소</span><span className="text-ink font-semibold">{e.region}</span></div>
        <div className="flex gap-2"><span className="w-10 shrink-0 text-text-tertiary">참가비</span><span className="text-ink font-semibold">{feeLabel(e.fee, e.fee_rate)}</span></div>
      </div>
      <span className="btn-primary w-full">{t === 'apply' ? '신청하기' : '자세히 보기'} →</span>
    </Link>
  );
}

/** 맞춤 행사 나머지 — 작게 */
function EventMini({ event: e }: { event: EventRow }) {
  const t = eventType(e);
  const d = daysUntil(e.deadline);
  const urgent = d !== null && d <= 3;
  return (
    <Link href={`/events/${e.id}`} className={`card card-hover ${t === 'apply' ? 'card-apply' : 'card-info'} block`}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className={`badge ${t === 'apply' ? 'badge-warning' : 'badge-info'}`}>{t === 'apply' ? '신청형' : '정보형'}</span>
        <span className={`text-[12.5px] font-bold ${urgent ? 'text-danger' : 'text-text-tertiary'}`}>{deadlineLabel(e.deadline)}</span>
      </div>
      <div className="t-card mb-2">{e.name}</div>
      <div className="flex items-center gap-2 text-[13px] text-text-secondary">
        <span className="text-ink font-semibold">{e.region}</span>
        <span className="text-text-tertiary">·</span>
        <span className="text-ink font-semibold">{feeLabel(e.fee, e.fee_rate)}</span>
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
