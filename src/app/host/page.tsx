'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AppNav from '@/components/AppNav';
import Icon from '@/components/Icon';
import AnnouncementBanner from '@/components/AnnouncementBanner';
import {
  fetchApplicationsForEvent,
  fetchMyHostEvents,
  fetchMyProfile,
  flushPendingBusinessCard,
  uploadBusinessCard,
  fetchEventFavoriteCounts,
  fetchEvents,
} from '@/lib/supabase/queries';
import { deadlineLabel, periodLabel, daysUntil, wonCompact, eventType } from '@/lib/types';
import type { ApplicationWithRelations, EventRow, Profile } from '@/lib/types';

/**
 * 주최사 대시보드 · Supabase 연동
 * 자기 행사 목록 → 선택 → 신청자 승인/거절 실행
 */

export default function HostDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [applications, setApplications] = useState<ApplicationWithRelations[]>([]);
  const [favCounts, setFavCounts] = useState<Record<string, number>>({});
  const [allEvents, setAllEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingApps, setLoadingApps] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const p = await fetchMyProfile();
        setProfile(p);
        if (p) {
          // 가입 시 임시 보관한 명함을 첫 로그인에 업로드 (이메일 인증 ON 대응)
          if (p.role === 'host' && !p.business_card_url) {
            const url = await flushPendingBusinessCard(p.id).catch(() => null);
            if (url) setProfile({ ...p, business_card_url: url });
          }
          const list = await fetchMyHostEvents(p.id);
          setEvents(list);
          if (list.length > 0) setSelectedEventId(list[0].id);
          // v46: 내 행사들 찜 수 일괄 조회 (실패 무시)
          try { setFavCounts(await fetchEventFavoriteCounts(list.map((e) => e.id))); } catch { /* 무시 */ }
          // v46: 전국 행사 현황 (대시보드 활성화 지표 · 실패 무시)
          try { setAllEvents(await fetchEvents({})); } catch { /* 무시 */ }
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedEventId) {
      setApplications([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingApps(true);
      try {
        const apps = await fetchApplicationsForEvent(selectedEventId);
        if (!cancelled) setApplications(apps);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoadingApps(false);
      }
    })();
    return () => { cancelled = true; };
  }, [selectedEventId]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const pendingCount = applications.filter((a) => a.status === 'pending').length;
  const approvedCount = applications.filter((a) => a.status === 'approved').length;
  const rejectedCount = applications.filter((a) => a.status === 'rejected').length;

  const days = selectedEvent
    ? Math.max(1, Math.ceil((new Date(selectedEvent.end_date).getTime() - new Date(selectedEvent.start_date).getTime()) / 86400000) + 1)
    : 0;
  const dday = selectedEvent ? daysUntil(selectedEvent.start_date) : null;
  const expectedRevenue = selectedEvent ? selectedEvent.fee * days * approvedCount : 0;
  const platformFee = Math.round(expectedRevenue * 0.05);

  // v46: 전국 플랫폼 현황 (대시보드 활성화 지표) + 다가오는 전국 행사
  const todayStr = useMemo(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, []);
  const platformStats = useMemo(() => {
    const ym = todayStr.slice(0, 7);
    let total = 0, recruiting = 0, thisMonth = 0, festival = 0;
    for (const e of allEvents) {
      if (e.status === 'canceled') continue;
      total++;
      const t = e.kind ?? eventType(e);
      const notEnded = !e.end_date || e.end_date >= todayStr;
      if (t === 'apply' && e.status === 'open' && notEnded && (!e.deadline || e.deadline >= todayStr)) recruiting++;
      if ((e.start_date || '').slice(0, 7) <= ym && (e.end_date || e.start_date || '').slice(0, 7) >= ym) thisMonth++;
      if (e.category === '축제') festival++;
    }
    return { total, recruiting, thisMonth, festival };
  }, [allEvents, todayStr]);
  const upcomingEvents = useMemo(() =>
    allEvents
      .filter((e) => e.status !== 'canceled' && (e.start_date || '') >= todayStr)
      .sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999'))
      .slice(0, 6),
    [allEvents, todayStr]);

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

  if (events.length === 0) {
    return (
      <main className="min-h-screen bg-page">
        <AppNav role="host" />
        <div className="container-app py-12 space-y-4">
          <HostStatusBanner status={profile.status} />
          <BusinessCardPrompt profile={profile} onDone={(url) => setProfile({ ...profile, business_card_url: url })} />
          <div className="card text-center py-16">
            <div className="text-[16px] font-bold text-ink mb-2">등록된 행사가 없습니다</div>
            <div className="t-sub mb-6">{profile.status === '정상' ? '첫 행사를 등록해서 파트너 신청을 받아보세요' : '가입 승인 후 행사를 등록할 수 있습니다'}</div>
            {profile.status === '정상' && <Link href="/host/create-event" className="btn-primary">+ 새 행사 등록</Link>}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-page">
      <AppNav role="host" />

      <div className="container-app py-8 md:py-12">
        {/* 공지 배너 (관리자 발행 · 대상별) */}
        <AnnouncementBanner />

        {/* 인사 */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-[24px] font-extrabold text-ink tracking-[-0.02em]">
            안녕하세요, {profile.business_name ?? profile.name}님
          </h1>
          {profile.status === '정상' && <Link href="/host/create-event" className="btn-primary hidden sm:inline-flex">+ 새 행사</Link>}
        </div>

        {/* 가입 심사/반려 상태 안내 */}
        <HostStatusBanner status={profile.status} />

        {/* 명함 미등록 시 재업로드 (이메일 인증 링크를 다른 기기서 열어 자동저장 실패한 경우 대비) */}
        <div className="mb-3">
          <BusinessCardPrompt profile={profile} onDone={(url) => setProfile({ ...profile, business_card_url: url })} />
        </div>

        {/* v46: 전국 플랫폼 현황 — 혼자가 아니라 활발히 운영되는 플랫폼임을 체감 */}
        {platformStats.total > 0 && (
          <div className="card mb-4 py-3.5">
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
        )}

        {/* 행사 선택 */}
        <select value={selectedEventId} onChange={(e) => setSelectedEventId(e.target.value)} className="input mb-3">
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name} · {periodLabel(e.start_date, e.end_date)} · {deadlineLabel(e.deadline)}
            </option>
          ))}
        </select>

        {error && (
          <div className="card mb-6" style={{ borderColor: '#E0DACB' }}>
            <div className="text-[13px] font-bold text-warning mb-1">정보를 불러오지 못했어요</div>
            <div className="text-[12px] text-text-secondary">{error}</div>
          </div>
        )}

        {/* 다음 할 일 — 이 행사에 심사 대기가 있으면 가장 눈에 띄게 안내 */}
        {pendingCount > 0 && (
          <Link
            href="/host/applicants"
            className="card card-hover block mb-3"
            style={{ background: 'var(--warning-bg)', borderColor: '#E8D27A' }}
          >
            <div className="mb-2.5">
              <span
                className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold px-2.5 py-1 rounded-full"
                style={{ background: '#FBE8A5', color: 'var(--warning)' }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#7A5B00' }} />
                다음 할 일 · 심사 대기
              </span>
            </div>
            <div className="text-[18px] font-extrabold text-ink leading-snug mb-1.5">
              이 행사 신청 {pendingCount}건이 심사를 기다려요
            </div>
            <div className="t-sub mb-4" style={{ color: 'var(--text-secondary)' }}>
              승인하면 파트너에게 현장 입점 확인증이 발급됩니다.
            </div>
            <span className="btn-primary w-full">신청자 관리하기 →</span>
          </Link>
        )}

        {/* 선택 행사 상태 카드 */}
        <div className="card mb-8">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <div className="text-[16px] font-extrabold text-ink truncate">{selectedEvent?.name ?? '행사를 선택하세요'}</div>
              {selectedEvent && (
                <>
                  <div className="text-[12px] text-text-secondary mt-0.5">
                    {periodLabel(selectedEvent.start_date, selectedEvent.end_date)} · {days}일간 · {dday !== null && dday > 0 ? `D-${dday}` : dday === 0 ? '오늘' : '종료'}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-[12px] text-text-tertiary" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    <span><Icon name="eye" size={13} /> 조회 <b className="text-ink-soft">{(selectedEvent.view_count ?? 0).toLocaleString()}</b></span>
                    <span>★ 관심 <b className="text-ink-soft">{favCounts[selectedEvent.id] ?? 0}</b></span>
                  </div>
                </>
              )}
            </div>
            {selectedEvent && (
              <Link href={`/host/events/${selectedEvent.id}/edit`} className="text-[12px] font-bold text-text-tertiary hover:text-ink shrink-0">수정</Link>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <HostMetric label="신청 파트너" value={`${applications.length}${selectedEvent?.capacity ? `/${selectedEvent.capacity}` : ''}`} sub={`${approvedCount}자리 확정`} />
            <HostMetric label="승인 대기" value={String(pendingCount)} sub={pendingCount > 0 ? '검토 필요' : '없음'} warn={pendingCount > 0} />
            <HostMetric label="예상 수익" value={wonCompact(expectedRevenue)} sub={`확정 ${approvedCount}자리`} />
            <HostMetric label="D-day" value={dday !== null && dday > 0 ? `${dday}일` : dday === 0 ? '오늘' : '종료'} sub={dday !== null && dday <= 7 && dday >= 0 ? '임박' : ''} warn={dday !== null && dday <= 7 && dday >= 0} />
          </div>
        </div>

        {/* 신청 파트너 요약 → 심사는 신청자 관리에서 */}
        <div className="mb-8">
          <div className="flex items-end justify-between mb-4">
            <div>
              <div className="t-section">신청 파트너</div>
              <div className="t-sub mt-1">이 행사 신청 {applications.length}건 · 심사는 신청자 관리에서</div>
            </div>
            <Link href="/host/applicants" className="btn-primary text-[13px] shrink-0">신청자 관리 →</Link>
          </div>

          {/* 상태별 수 */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            <StatTile label="승인 대기" n={pendingCount} tone="warning" />
            <StatTile label="승인" n={approvedCount} tone="success" />
            <StatTile label="거절" n={rejectedCount} tone="danger" />
          </div>

          {/* 읽기 전용 목록 (심사·정보열람은 신청자 관리 페이지) */}
          <div className="card p-0 overflow-hidden">
            {loadingApps ? (
              <div className="p-8">
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-muted rounded w-1/2" />
                  <div className="h-4 bg-muted rounded w-3/4" />
                </div>
              </div>
            ) : applications.length === 0 ? (
              <div className="p-12 text-center">
                <div className="text-[14px] font-semibold text-ink mb-1">아직 신청이 없습니다</div>
                <div className="t-sub">공고를 공유하거나 신청 마감일을 미뤄보세요</div>
              </div>
            ) : (
              applications.map((a, i) => {
                const seller = a.seller;
                const name = seller?.business_name || seller?.name || '(익명 파트너)';
                return (
                  <Link
                    key={a.id}
                    href="/host/applicants"
                    className={`flex items-center justify-between gap-3 p-4 ${i !== applications.length - 1 ? 'border-b border-line-faint' : ''} hover:bg-surface-sunken transition-colors`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-bold text-ink truncate">{name}</span>
                        {a.status === 'approved' && <span className="badge badge-success">승인</span>}
                        {a.status === 'rejected' && <span className="badge badge-danger">거절</span>}
                        {a.status === 'pending' && <span className="badge badge-warning">대기</span>}
                      </div>
                      <div className="text-[11px] text-text-tertiary mt-0.5 truncate">
                        {seller?.category ?? '업종 미기재'}{seller?.region ? ` · ${seller.region}` : ''} · 신청 {new Date(a.applied_at).toLocaleDateString('ko-KR')}
                      </div>
                    </div>
                    <span className="text-[12px] font-bold text-info shrink-0">신청자 관리에서 보기 →</span>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* 입점 확인증 · 정산 요약 */}
        {selectedEvent && (
          <div className="grid gap-6" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
            <div className="card">
              <div className="t-section">입점 확인증 <span className="text-[12px] font-semibold text-text-tertiary">(현장용)</span></div>
              <div className="t-sub mt-1 mb-4">승인 파트너에게 발급하는 <b>현장 체크인용 확인증</b>입니다. 현장에서 스캔해 입점 자격만 확인하며, <b>결제·정산과 무관</b>합니다.</div>
              <div className="grid gap-2 text-[13px] mb-4">
                <div className="flex justify-between p-3 rounded-input bg-surface-sunken">
                  <span className="text-text-secondary">발급 완료 (승인)</span>
                  <span className="font-extrabold text-ink">{approvedCount}건</span>
                </div>
                <div className="flex justify-between p-3 rounded-input bg-warning-bg">
                  <span className="text-warning font-semibold">심사 대기</span>
                  <span className="font-extrabold text-warning">{pendingCount}건</span>
                </div>
              </div>
              <ApprovedQrList applications={applications.filter((a) => a.status === 'approved')} />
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
                {selectedEvent.settlement_method && (
                  <div className="flex justify-between text-[12px]"><span className="text-text-tertiary">정산 방식</span><span className="font-semibold text-ink">{selectedEvent.settlement_method}</span></div>
                )}
                <div className="mt-1 text-[11px] text-text-tertiary">{selectedEvent.settlement_cycle || '행사 종료 후 3영업일'} 예정{selectedEvent.vat_included ? ' · 참가비 부가세 포함' : ' · 참가비 부가세 별도'}</div>
              </div>
            </div>
          </div>
        )}

        {/* v46: 다가오는 전국 행사 — 일정 잡기 참고 + 플랫폼 활성감 */}
        {upcomingEvents.length > 0 && (
          <div className="mt-8">
            <div className="flex items-end justify-between mb-4">
              <div>
                <div className="t-section">다가오는 전국 행사</div>
                <div className="t-sub mt-1">내 행사 일정을 잡을 때 참고하세요 · 전국에서 열리는 행사</div>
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
                      <span className="text-[11px] font-bold text-text-tertiary">{e.region}</span>
                      {dd !== null && dd >= 0 && <span className="text-[11px] font-extrabold text-accent-warm ml-auto">{dd === 0 ? '오늘' : `D-${dd}`}</span>}
                    </div>
                    <div className="text-[14px] font-bold text-ink line-clamp-1 mb-1">{e.name}</div>
                    <div className="text-[12px] text-text-secondary">{periodLabel(e.start_date, e.end_date)}</div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </main>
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
      <div className="card mb-3" style={{ borderColor: '#E4C97E', background: 'var(--warning-bg, #FBF5E6)' }}>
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
      <div className="card mb-3" style={{ borderColor: '#E0A99B', background: 'var(--danger-bg, #FBECE8)' }}>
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

function StatTile({ label, n, tone }: { label: string; n: number; tone: 'warning' | 'success' | 'danger' }) {
  const color = tone === 'success' ? 'var(--success,#1D6B2A)' : tone === 'danger' ? 'var(--danger,#9B2C22)' : 'var(--warning,#7A5B00)';
  return (
    <div className="rounded-input p-3 text-center" style={{ background: 'var(--bg-surface-sunken, #FDFBF6)' }}>
      <div className="text-[24px] font-extrabold leading-none" style={{ color, fontVariantNumeric: 'tabular-nums' }}>{n}</div>
      <div className="text-[12.5px] text-text-secondary mt-1">{label}</div>
    </div>
  );
}

function HostMetric({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-input p-3" style={{ background: 'var(--bg-surface-sunken, #FDFBF6)' }}>
      <div className="text-[12.5px] text-text-tertiary mb-1 truncate">{label}</div>
      <div className="text-[22px] font-extrabold text-ink leading-tight tracking-[-0.02em]" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div className={`text-[12px] mt-0.5 truncate ${warn ? 'text-warning font-semibold' : 'text-text-secondary'}`}>{sub}</div>}
    </div>
  );
}

