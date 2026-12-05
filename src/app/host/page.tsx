'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AppNav from '@/components/AppNav';
import Icon from '@/components/Icon';
import AnnouncementBanner from '@/components/AnnouncementBanner';
import {
  fetchApplicationsForHost,
  fetchApplicantSummaries,
  fetchRatingSummaries,
  updateApplicationStatus,
  fetchMyHostEvents,
  fetchMyProfile,
  flushPendingBusinessCard,
  uploadBusinessCard,
  fetchEventFavoriteCounts,
  fetchEvents,
} from '@/lib/supabase/queries';
import type { ApplicantSummary } from '@/lib/supabase/queries';
import { periodLabel, daysUntil, eventType } from '@/lib/types';
import type { ApplicationWithRelations, EventRow, Profile, RatingSummary } from '@/lib/types';

/**
 * 주최 홈(데일리 · 흐름) · Supabase 연동
 * 접수(＋새 행사) → 매칭 심사(적합도 신호로 판단·선택) → 내 행사 현황 → 후속 관리.
 * 행사 1개 드롭다운이 아니라 내 행사 전체를 흐름으로 보여준다. 데이터는 한 번에(fetchApplicationsForHost).
 */

type EvStatus = 'open' | 'live' | 'soon' | 'ended';

function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function eventStatus(e: EventRow, today: string): EvStatus {
  if (e.status === 'canceled') return 'ended';
  const ended = e.end_date ? e.end_date < today : false;
  if (ended) return 'ended';
  const started = e.start_date ? e.start_date <= today : false;
  if (started) return 'live';
  const dl = daysUntil(e.deadline);
  if (e.deadline && dl !== null && dl >= 0 && dl <= 3) return 'soon';
  return 'open';
}

function firstToken(s?: string | null): string {
  return (s ?? '').trim().split(/\s+/)[0] || '';
}
function regionMatch(a?: string | null, b?: string | null): boolean {
  const ta = firstToken(a), tb = firstToken(b);
  if (!ta || !tb) return false;
  return ta === tb || ta.slice(0, 2) === tb.slice(0, 2);
}

export default function HostDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [hostApps, setHostApps] = useState<ApplicationWithRelations[]>([]);
  const [summaries, setSummaries] = useState<Record<string, ApplicantSummary>>({});
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  const [favCounts, setFavCounts] = useState<Record<string, number>>({});
  const [allEvents, setAllEvents] = useState<EventRow[]>([]);
  const [acting, setActing] = useState<string | null>(null); // 승인 처리 중 application id
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const today = useMemo(() => todayString(), []);

  useEffect(() => {
    (async () => {
      try {
        const p = await fetchMyProfile();
        setProfile(p);
        if (!p || p.role !== 'host') { setLoading(false); return; }
        // 가입 시 임시 보관한 명함을 첫 로그인에 업로드 (이메일 인증 ON 대응)
        if (!p.business_card_url) {
          const url = await flushPendingBusinessCard(p.id).catch(() => null);
          if (url) setProfile({ ...p, business_card_url: url });
        }
        const [list, apps] = await Promise.all([
          fetchMyHostEvents(p.id),
          fetchApplicationsForHost(p.id).catch(() => [] as ApplicationWithRelations[]),
        ]);
        setEvents(list);
        setHostApps(apps);
        // 보조 지표(실패 무시)
        fetchEventFavoriteCounts(list.map((e) => e.id)).then(setFavCounts).catch(() => {});
        fetchEvents({}).then(setAllEvents).catch(() => {});
        // 매칭 심사용 적합도 신호 — 심사 대기 신청자 전체를 배치로
        const pendingIds = [...new Set(apps.filter((a) => a.status === 'pending').map((a) => a.seller_id).filter(Boolean))];
        if (pendingIds.length > 0) {
          const [summ, rat] = await Promise.all([
            fetchApplicantSummaries(pendingIds).catch(() => ({})),
            fetchRatingSummaries(pendingIds).catch(() => ({})),
          ]);
          setSummaries(summ);
          setRatings(rat);
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // 행사별 집계
  const byEvent = useMemo(() => {
    const m = new Map<string, { pending: number; approved: number; total: number }>();
    for (const a of hostApps) {
      const k = a.event_id;
      const cur = m.get(k) ?? { pending: 0, approved: 0, total: 0 };
      cur.total++;
      if (a.status === 'pending') cur.pending++;
      else if (a.status === 'approved') cur.approved++;
      m.set(k, cur);
    }
    return m;
  }, [hostApps]);

  // 이 주최와의 재참여(승인 이력) 횟수 · seller_id → count
  const reHireBySeller = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of hostApps) {
      if (a.status === 'approved' && a.seller_id) m.set(a.seller_id, (m.get(a.seller_id) ?? 0) + 1);
    }
    return m;
  }, [hostApps]);

  const totalPending = useMemo(() => hostApps.filter((a) => a.status === 'pending').length, [hostApps]);
  const soonCount = useMemo(() => events.filter((e) => eventStatus(e, today) === 'soon').length, [events, today]);

  // 매칭 심사 포커스: 심사 대기가 있는 행사 중 마감 임박 우선
  const focusEvent = useMemo(() => {
    const cands = events
      .filter((e) => (byEvent.get(e.id)?.pending ?? 0) > 0)
      .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'));
    return cands[0] ?? null;
  }, [events, byEvent]);

  const focusPending = useMemo(
    () => (focusEvent ? hostApps.filter((a) => a.event_id === focusEvent.id && a.status === 'pending') : []),
    [focusEvent, hostApps]
  );

  // 후속 관리 대상: 확정(승인) 있는 행사 중 진행중 우선, 없으면 가장 가까운
  const followEvent = useMemo(() => {
    const withApproved = events
      .map((e) => ({ e, ap: byEvent.get(e.id)?.approved ?? 0, st: eventStatus(e, today) }))
      .filter((x) => x.ap > 0);
    if (withApproved.length === 0) return null;
    const live = withApproved.find((x) => x.st === 'live');
    return (live ?? withApproved.sort((a, b) => (a.e.start_date ?? '9999').localeCompare(b.e.start_date ?? '9999'))[0]).e;
  }, [events, byEvent, today]);

  // 내 행사 정렬: 할 일 많은 순(심사 대기 → 임박 → 모집중 → 진행중 → 종료)
  const sortedEvents = useMemo(() => {
    const rank = (e: EventRow) => {
      const pend = byEvent.get(e.id)?.pending ?? 0;
      const st = eventStatus(e, today);
      if (pend > 0) return 0;
      if (st === 'soon') return 1;
      if (st === 'open') return 2;
      if (st === 'live') return 3;
      return 4;
    };
    return [...events].sort((a, b) => rank(a) - rank(b) || (a.start_date ?? '').localeCompare(b.start_date ?? ''));
  }, [events, byEvent, today]);

  async function handlePick(a: ApplicationWithRelations) {
    if (!profile) return;
    const name = a.seller?.business_name || a.seller?.name || '이 파트너';
    if (!window.confirm(`${name}을(를) 이 행사 파트너로 선택(승인)할까요?\n승인하면 입점 확인증이 발급됩니다.`)) return;
    setActing(a.id);
    try {
      await updateApplicationStatus(a.id, 'approved', profile.id);
      setHostApps((prev) => prev.map((x) => (x.id === a.id ? { ...x, status: 'approved' } : x)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActing(null);
    }
  }

  // v46: 전국 플랫폼 현황 + 다가오는 전국 행사
  const platformStats = useMemo(() => {
    const ym = today.slice(0, 7);
    let total = 0, recruiting = 0, thisMonth = 0, festival = 0;
    for (const e of allEvents) {
      if (e.status === 'canceled') continue;
      total++;
      const t = e.kind ?? eventType(e);
      const notEnded = !e.end_date || e.end_date >= today;
      if (t === 'apply' && e.status === 'open' && notEnded && (!e.deadline || e.deadline >= today)) recruiting++;
      if ((e.start_date || '').slice(0, 7) <= ym && (e.end_date || e.start_date || '').slice(0, 7) >= ym) thisMonth++;
      if (e.category === '축제') festival++;
    }
    return { total, recruiting, thisMonth, festival };
  }, [allEvents, today]);
  const upcomingEvents = useMemo(() =>
    allEvents
      .filter((e) => e.status !== 'canceled' && (e.start_date || '') >= today)
      .sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999'))
      .slice(0, 6),
    [allEvents, today]);

  if (loading) {
    return (
      <main className="min-h-screen bg-page">
        <AppNav role="host" />
        <div className="container-app py-12">
          <div className="animate-pulse space-y-4 max-w-[720px]">
            <div className="h-4 bg-muted rounded w-32" />
            <div className="h-8 bg-muted rounded w-2/3" />
            <div className="h-4 bg-muted rounded w-full" />
          </div>
        </div>
      </main>
    );
  }

  if (!profile || profile.role !== 'host') {
    return (
      <main className="min-h-screen bg-page">
        <AppNav role="host" />
        <div className="container-app py-12">
          <div className="card">
            <div className="text-[16px] font-bold text-ink mb-2">행사 주최 계정으로 로그인이 필요합니다</div>
            <div className="text-[13px] text-text-secondary mb-4">현재 계정으로는 이 페이지에 접근할 수 없습니다.</div>
            <Link href="/login" className="btn-primary">로그인 →</Link>
          </div>
        </div>
      </main>
    );
  }

  const canCreate = profile.status === '정상' || profile.status == null;

  return (
    <main className="min-h-screen bg-page">
      <AppNav role="host" />

      <div className="container-app py-8 md:py-12">
        {/* 공지 배너 (관리자 발행 · 대상별) */}
        <AnnouncementBanner />

        {/* ① 인사 + 접수(새 행사) · 크림 히어로 */}
        <section className="animate-fh-up">
          <div className="rounded-card p-5 md:p-6 border" style={{ background: 'var(--cream, #FFF7DE)', borderColor: 'var(--line, #E7E2D6)' }}>
            <h1 className="text-[22px] md:text-[24px] font-extrabold text-ink tracking-[-0.02em] mb-1">
              안녕하세요, {profile.business_name ?? profile.name}님
            </h1>
            <div className="text-[13px] text-text-secondary mb-3">
              {today.replace(/-/g, '.')} · 내 행사 {events.length}개 운영 중
            </div>
            {canCreate && <Link href="/host/create-event" className="btn-primary w-full">＋ 새 행사 등록</Link>}
          </div>

          {/* ② 조용한 상태 줄 */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="status-chip"><span className="w-1.5 h-1.5 rounded-full bg-info" />내 행사 {events.length}</span>
            <span className="status-chip"><span className={`w-1.5 h-1.5 rounded-full ${totalPending > 0 ? 'bg-warning' : 'bg-success'}`} />심사 대기 {totalPending}</span>
            {soonCount > 0 && <span className="status-chip"><span className="w-1.5 h-1.5 rounded-full bg-danger" />마감 임박 {soonCount}</span>}
            <Link href="/host/applicants" className="text-[12.5px] font-semibold text-accent-warm hover:text-accent-deep ml-auto">신청자 관리 →</Link>
          </div>
        </section>

        {/* 가입 심사/반려 상태 · 명함 */}
        <div className="mt-4 space-y-3">
          <HostStatusBanner status={profile.status} />
          <BusinessCardPrompt profile={profile} onDone={(url) => setProfile({ ...profile, business_card_url: url })} />
        </div>

        {error && (
          <div className="card mt-4" style={{ borderColor: '#E0DACB' }}>
            <div className="text-[13px] font-bold text-warning mb-1">정보를 불러오지 못했어요</div>
            <div className="text-[12px] text-text-secondary">{error}</div>
          </div>
        )}

        {/* ③ 매칭 심사 — 신청자가 내 행사와 맞는지 판단·선택 */}
        {focusEvent && focusPending.length > 0 && (
          <section className="mt-6">
            <div className="card" style={{ background: 'var(--warning-bg)', borderColor: '#E8D27A' }}>
              <div className="mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold px-2.5 py-1 rounded-full" style={{ background: '#FBE8A5', color: 'var(--warning)' }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#7A5B00' }} />
                  지금 할 일 · 매칭 심사
                </span>
              </div>
              <div className="text-[16px] font-extrabold text-ink leading-snug mb-3">
                <span className="text-accent-deep">{focusEvent.name}</span> · 신청 {focusPending.length}명이 내 행사와 맞는지 판단하세요
              </div>

              <div className="space-y-2">
                {focusPending.slice(0, 3).map((a) => (
                  <ApplicantMatchRow
                    key={a.id}
                    app={a}
                    event={focusEvent}
                    summary={a.seller_id ? summaries[a.seller_id] : undefined}
                    rating={a.seller_id ? ratings[a.seller_id] : undefined}
                    reHire={a.seller_id ? reHireBySeller.get(a.seller_id) ?? 0 : 0}
                    acting={acting === a.id}
                    onPick={() => handlePick(a)}
                  />
                ))}
              </div>

              <Link href="/host/applicants" className="btn-primary w-full mt-3">
                신청자 {focusPending.length}명 매칭·선택 →
              </Link>
            </div>
          </section>
        )}

        {/* ④ 내 행사 현황 */}
        <section className="mt-8">
          <div className="flex items-end justify-between mb-1">
            <h2 className="t-section">내 행사 현황</h2>
            <Link href="/host/events" className="text-[13px] font-semibold text-accent-warm hover:text-accent-deep">전체 ›</Link>
          </div>
          <div className="t-sub mb-4">상태별로 지금 할 일이 바로 보여요</div>

          {sortedEvents.length === 0 ? (
            <div className="card text-center py-12">
              <div className="text-[15px] font-extrabold text-ink mb-1">등록된 행사가 없습니다</div>
              <div className="t-sub mb-4">{canCreate ? '첫 행사를 등록해서 파트너 신청을 받아보세요' : '가입 승인 후 행사를 등록할 수 있습니다'}</div>
              {canCreate && <Link href="/host/create-event" className="btn-primary text-[13px]">＋ 새 행사 등록</Link>}
            </div>
          ) : (
            <div className="space-y-2">
              {sortedEvents.map((e) => (
                <EventStatusCard
                  key={e.id}
                  event={e}
                  status={eventStatus(e, today)}
                  agg={byEvent.get(e.id)}
                  fav={favCounts[e.id] ?? 0}
                />
              ))}
            </div>
          )}
        </section>

        {/* ⑤ 후속 관리 — 확정 파트너 입점·정산 */}
        {followEvent && (
          <FollowUpSection
            event={followEvent}
            agg={byEvent.get(followEvent.id)}
            approvedApps={hostApps.filter((a) => a.event_id === followEvent.id && a.status === 'approved')}
            today={today}
          />
        )}

        {/* 전국 플랫폼 현황 (참고) */}
        {platformStats.total > 0 && (
          <section className="mt-8">
            <div className="card py-3.5">
              <div className="flex items-center justify-between mb-2.5">
                <div className="text-[12px] font-bold text-ink">전국 플랫폼 현황</div>
                <Link href="/calendar" className="text-[12px] font-bold text-info hover:underline shrink-0">전체 행사 달력 →</Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <PlatformTile label="등록 행사" value={platformStats.total.toLocaleString()} accent />
                <PlatformTile label="모집 중" value={platformStats.recruiting.toLocaleString()} />
                <PlatformTile label="이번 달 진행" value={platformStats.thisMonth.toLocaleString()} />
                <PlatformTile label="축제" value={platformStats.festival.toLocaleString()} />
              </div>
            </div>
          </section>
        )}

        {/* 다가오는 전국 행사 — 일정 참고 */}
        {upcomingEvents.length > 0 && (
          <section className="mt-8">
            <div className="flex items-end justify-between mb-4">
              <div>
                <div className="t-section">다가오는 전국 행사</div>
                <div className="t-sub mt-1">내 행사 일정을 잡을 때 참고하세요</div>
              </div>
              <Link href="/calendar" className="btn-secondary text-[13px] shrink-0">행사 달력 →</Link>
            </div>
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
              {upcomingEvents.map((e) => {
                const t = e.kind ?? eventType(e);
                const dd = daysUntil(e.start_date);
                return (
                  <Link key={e.id} href={`/events/${e.id}`} className="card card-hover block p-4">
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className={`badge ${t === 'apply' ? 'badge-warning' : 'badge-info'}`}>{t === 'apply' ? '모집' : (e.category || '정보')}</span>
                      <span className="text-[12px] font-bold text-text-tertiary">{e.region}</span>
                      {dd !== null && dd >= 0 && <span className="text-[12px] font-extrabold text-accent-warm ml-auto">{dd === 0 ? '오늘' : `D-${dd}`}</span>}
                    </div>
                    <div className="text-[14px] font-bold text-ink line-clamp-1 mb-1">{e.name}</div>
                    <div className="text-[12px] text-text-secondary">{periodLabel(e.start_date, e.end_date)}</div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

/* ── 매칭 심사 신청자 행 (적합도 신호 + 인라인 선택) ───────────── */
function ApplicantMatchRow({
  app, event, summary, rating, reHire, acting, onPick,
}: {
  app: ApplicationWithRelations; event: EventRow;
  summary?: ApplicantSummary; rating?: RatingSummary; reHire: number;
  acting: boolean; onPick: () => void;
}) {
  const s = app.seller;
  const name = s?.business_name || s?.name || '(익명 파트너)';
  const sameRegion = regionMatch(s?.region, event.region);
  const docV = summary?.docVerified ?? 0;
  return (
    <div className="flex items-center gap-3 bg-surface border border-line rounded-input p-2.5">
      <div className="w-9 h-9 rounded-input bg-surface-sunken border border-line-faint flex items-center justify-center text-[16px] shrink-0" aria-hidden>
        {s?.category?.includes('커피') || s?.category?.includes('음료') ? '☕' : '🥘'}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-extrabold text-ink truncate mb-1">{name}</div>
        <div className="flex flex-wrap gap-1">
          {s?.category && <Fit tone="ok">✓ 업종 {s.category}</Fit>}
          <Fit tone={sameRegion ? 'ok' : 'neutral'}>{sameRegion ? '지역 일치' : (firstToken(s?.region) || '지역 미기재')}</Fit>
          {rating && rating.review_count > 0
            ? <Fit tone="star">★ {rating.avg_score.toFixed(1)}</Fit>
            : <Fit tone="neutral">평가 신규</Fit>}
          {docV > 0 ? <Fit tone="ok">서류 {docV}검증</Fit> : <Fit tone="neutral">서류 미검증</Fit>}
          {reHire > 0 && <Fit tone="re">재참여 {reHire}회</Fit>}
        </div>
      </div>
      <button
        onClick={onPick}
        disabled={acting}
        className={`btn-primary text-[12.5px] py-2 px-3.5 shrink-0 self-center ${acting ? 'opacity-60 pointer-events-none' : ''}`}
      >
        {acting ? '처리 중…' : '선택'}
      </button>
    </div>
  );
}

function Fit({ tone, children }: { tone: 'ok' | 'neutral' | 'star' | 're'; children: React.ReactNode }) {
  const cls = {
    ok: 'bg-success-bg text-success',
    star: 'text-accent-deep',
    neutral: 'bg-surface-sunken text-text-secondary border border-line-faint',
    re: 'bg-surface-sunken text-text-secondary border border-line-faint',
  }[tone];
  const extra = tone === 'star' ? { background: '#FFF3C4' } : undefined;
  return <span className={`text-[10.5px] font-bold rounded px-1.5 py-0.5 whitespace-nowrap ${cls}`} style={extra}>{children}</span>;
}

/* ── 내 행사 상태 카드 ───────────────────────────────────────── */
function EventStatusCard({ event: e, status, agg, fav }: { event: EventRow; status: EvStatus; agg?: { pending: number; approved: number; total: number }; fav: number }) {
  const pending = agg?.pending ?? 0;
  const approved = agg?.approved ?? 0;
  const total = agg?.total ?? 0;
  const dd = daysUntil(status === 'live' ? e.end_date : e.start_date);
  const ddLabel = status === 'ended' ? '종료' : status === 'live' ? '진행중' : dd === 0 ? '오늘' : dd !== null && dd > 0 ? `D-${dd}` : '—';
  const bar = { open: 'bg-success', live: 'bg-info', soon: 'bg-danger', ended: 'bg-text-tertiary' }[status];
  const st = {
    open: { t: '모집중', cls: 'badge-success' },
    live: { t: '진행중', cls: 'badge-info' },
    soon: { t: '마감임박', cls: 'badge-danger' },
    ended: { t: '종료', cls: '' },
  }[status];
  const action = pending > 0 || status === 'open' || status === 'soon' ? { href: '/host/applicants', label: '신청자 관리' } : { href: `/host/events/${e.id}/edit`, label: '관리' };
  return (
    <Link href={action.href} className="flex items-stretch gap-3 bg-surface border border-line rounded-card p-3 card-hover">
      <span className={`w-1 rounded-pill shrink-0 ${bar}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 mb-1">
          <span className={`badge ${st.cls}`}>{st.t}</span>
          <span className="text-[14px] font-extrabold text-ink truncate">{e.name}</span>
        </div>
        <div className="text-[12.5px] text-text-secondary" style={{ fontVariantNumeric: 'tabular-nums' }}>
          신청 <b className="text-ink">{total}</b> · 확정 <b className="text-ink">{approved}</b>{e.capacity ? `/${e.capacity}` : ''}
          {pending > 0 && <span className="text-warning font-semibold"> · 심사 대기 {pending}</span>}
          {fav > 0 && <span className="text-text-tertiary"> · ★ {fav}</span>}
        </div>
      </div>
      <div className="text-right shrink-0 self-center">
        <div className={`text-[12px] font-extrabold ${status === 'soon' ? 'text-danger' : 'text-accent-warm'}`}>{ddLabel}</div>
        <div className="text-[12px] font-bold text-info mt-0.5">{action.label}</div>
      </div>
    </Link>
  );
}

/* ── 후속 관리 ───────────────────────────────────────────────── */
function FollowUpSection({ event: e, agg, approvedApps, today }: { event: EventRow; agg?: { pending: number; approved: number; total: number }; approvedApps: ApplicationWithRelations[]; today: string }) {
  const approved = agg?.approved ?? 0;
  const days = Math.max(1, Math.ceil((new Date(e.end_date).getTime() - new Date(e.start_date).getTime()) / 86400000) + 1);
  const expectedRevenue = e.fee * days * approved;
  const platformFee = Math.round(expectedRevenue * 0.05);
  const issued = approvedApps.filter((a) => a.qr_token).length;
  return (
    <section className="mt-8">
      <div className="flex items-end justify-between mb-1">
        <h2 className="t-section">후속 관리 · {e.name}</h2>
      </div>
      <div className="t-sub mb-4">확정된 파트너 입점·정산을 한 곳에서</div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <div className="card">
          <div className="t-section">입점 확인증 <span className="text-[12px] font-semibold text-text-tertiary">(현장용)</span></div>
          <div className="t-sub mt-1 mb-4">승인 파트너에게 발급하는 <b>현장 체크인용 확인증</b>입니다. 입점 자격만 확인하며 <b>결제·정산과 무관</b>합니다.</div>
          <div className="grid gap-2 text-[13px] mb-4">
            <div className="flex justify-between p-3 rounded-input bg-surface-sunken">
              <span className="text-text-secondary">발급 완료</span>
              <span className="font-extrabold text-success" style={{ fontVariantNumeric: 'tabular-nums' }}>{issued} / {approved}</span>
            </div>
          </div>
          <ApprovedQrList applications={approvedApps} />
        </div>

        <div className="card">
          <div className="t-section mb-4">정산 요약 (예상)</div>
          <div className="space-y-3 text-[13px]">
            <div className="flex justify-between"><span className="text-text-secondary">참가비 합계</span><span className="font-semibold text-ink" style={{ fontVariantNumeric: 'tabular-nums' }}>₩{expectedRevenue.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-text-secondary">플랫폼 수수료 (5%)</span><span className="font-semibold text-ink" style={{ fontVariantNumeric: 'tabular-nums' }}>-₩{platformFee.toLocaleString()}</span></div>
            <div className="border-t border-line-faint pt-3 flex justify-between items-baseline">
              <span className="font-bold text-ink">정산 예정액</span>
              <span className="text-[20px] font-extrabold text-ink" style={{ fontVariantNumeric: 'tabular-nums' }}>₩{(expectedRevenue - platformFee).toLocaleString()}</span>
            </div>
            {e.settlement_method && (
              <div className="flex justify-between text-[12px]"><span className="text-text-tertiary">정산 방식</span><span className="font-semibold text-ink">{e.settlement_method}</span></div>
            )}
            <div className="mt-1 text-[11px] text-text-tertiary">{e.settlement_cycle || '행사 종료 후 3영업일'} 예정{e.vat_included ? ' · 참가비 부가세 포함' : ' · 참가비 부가세 별도'}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PlatformTile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-input p-3" style={{ background: accent ? 'var(--warning-bg, #FFF3C4)' : 'var(--bg-surface-sunken, #FDFBF6)' }}>
      <div className="text-[22px] font-extrabold text-ink leading-none" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      <div className="text-[12.5px] text-text-secondary mt-1">{label}</div>
    </div>
  );
}

function HostStatusBanner({ status }: { status?: string | null }) {
  if (status === '가입 심사') {
    return (
      <div className="card" style={{ borderColor: '#E4C97E', background: 'var(--warning-bg, #FBF5E6)' }}>
        <div className="flex items-start gap-3">
          <div className="leading-none mt-0.5"><Icon name="clock" size={20} className="text-warning" /></div>
          <div>
            <div className="text-[14px] font-bold text-ink mb-0.5">가입 심사 중입니다</div>
            <div className="text-[12px] text-text-secondary leading-relaxed">
              관리자 확인 후 행사 등록·신청 관리 기능이 열립니다. 승인 결과는 가입하신 이메일로 안내드립니다.
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (status === '반려') {
    return (
      <div className="card" style={{ borderColor: '#E0A99B', background: 'var(--danger-bg, #FBECE8)' }}>
        <div className="flex items-start gap-3">
          <div className="leading-none mt-0.5"><Icon name="warn" size={20} className="text-danger" /></div>
          <div>
            <div className="text-[14px] font-bold text-ink mb-0.5">가입이 반려되었습니다</div>
            <div className="text-[12px] text-text-secondary leading-relaxed">
              안내 메일의 사유를 확인해 정보를 보완한 뒤 고객센터로 재심사를 요청해 주세요. 현재는 행사 등록이 제한됩니다.
            </div>
          </div>
        </div>
      </div>
    );
  }
  return null;
}

function BusinessCardPrompt({ profile, onDone }: { profile: Profile; onDone: (url: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (profile.business_card_url) return null;

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setMsg('파일이 너무 큽니다 (최대 8MB)'); return; }
    setUploading(true);
    setMsg(null);
    try {
      const url = await uploadBusinessCard(profile.id, file);
      onDone(url);
    } catch (err) {
      setMsg('업로드 실패: ' + (err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="card" style={{ borderColor: '#E4C97E', background: 'var(--warning-bg, #FBF5E6)' }}>
      <div className="flex items-start gap-3">
        <div className="leading-none mt-0.5"><Icon name="id" size={20} className="text-warning" /></div>
        <div className="flex-1 min-w-0">
          <div className="text-[14px] font-bold text-ink mb-0.5">담당자 명함이 등록되지 않았습니다</div>
          <div className="text-[12px] text-text-secondary mb-3">
            신원 확인을 위해 명함(사업자·담당자 확인용)을 등록해 주세요. 가입 인증 메일을 다른 기기·브라우저에서 여신 경우 자동 저장이 누락될 수 있습니다.
          </div>
          <label className={`btn-primary text-[13px] cursor-pointer inline-flex ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
            {uploading ? '업로드 중…' : '명함 파일 선택'}
            <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleFile} disabled={uploading} />
          </label>
          {msg && <div className="text-[12px] text-warning font-semibold mt-2">{msg}</div>}
        </div>
      </div>
    </div>
  );
}

function ApprovedQrList({ applications }: { applications: ApplicationWithRelations[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  if (applications.length === 0) {
    return <div className="text-[12px] text-text-tertiary text-center py-2">승인된 파트너가 없습니다</div>;
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  async function copy(token: string, id: string) {
    try {
      await navigator.clipboard.writeText(`${origin}/verify/${token}`);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {}
  }

  return (
    <div className="space-y-2">
      <div className="t-sub">승인 파트너 입점 확인 링크</div>
      {applications.map((a) => {
        const name = a.seller?.business_name || a.seller?.name || '(파트너)';
        return (
          <div key={a.id} className="flex items-center gap-2 p-2.5 rounded-input bg-surface-sunken">
            <span className="flex-1 min-w-0 text-[13px] font-semibold text-ink truncate">{name}</span>
            {a.qr_token ? (
              <button onClick={() => copy(a.qr_token!, a.id)} className="btn-secondary text-[12px] py-1.5 px-2.5 shrink-0">
                {copied === a.id ? '복사됨 ✓' : '확인 링크 복사'}
              </button>
            ) : (
              <span className="text-[11px] text-text-tertiary shrink-0">발급 대기</span>
            )}
          </div>
        );
      })}
      <div className="text-[11px] text-text-tertiary mt-1">복사한 링크를 QR로 만들면 현장에서 스캔 확인할 수 있습니다.</div>
    </div>
  );
}
