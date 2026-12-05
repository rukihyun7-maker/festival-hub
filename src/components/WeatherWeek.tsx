'use client';

import { useEffect, useMemo, useState } from 'react';

/**
 * 홈 "내 지역 날씨" (기상청 단기+중기 · /api/weather?sido=)
 * - 기본 시도: 프로필 '활동 지역'(자유입력)에서 추출 → 없으면 저장값 → 서울
 * - variant='full'    : 7일 그리드 카드 (기존)
 * - variant='compact' : 데일리 홈 히어로용 한 줄 밴드(오늘+주말+대기질) + 주간예보 펼치기
 * - 키(DATA_GO_KR_KEY) 미설정이면 숨김
 */
type WDay = {
  date: string; dow: string; today: boolean; weekend: boolean;
  rain: number | null; tmin: number | null; tmax: number | null; sky: string; cur: number | null;
};
type WData = { configured: boolean; sido?: string; sidos?: string[]; shortTerm?: boolean; days?: WDay[] };
type AirLevel = { value: number; grade: number; label: string };
type AirData = { configured: boolean; pm25?: AirLevel | null; pm10?: AirLevel | null; dataTime?: string | null };

// 등급 색: 좋음·보통·나쁨·매우나쁨
const GRADE_COLOR = ['#1E88E5', '#1D6B2A', '#E8902A', '#C0392B'];

const SIDOS = ['서울', '인천', '경기', '강원', '충북', '충남', '대전', '세종', '전북', '전남·광주', '경북', '대구', '경남', '부산', '울산', '제주'];
const ALIASES: Record<string, string[]> = {
  서울: ['서울'], 인천: ['인천'], 경기: ['경기'], 강원: ['강원'],
  충북: ['충북', '충청북'], 충남: ['충남', '충청남'], 대전: ['대전'], 세종: ['세종'],
  전북: ['전북', '전라북'], '전남·광주': ['전남', '광주', '전라남'],
  경북: ['경북', '경상북'], 대구: ['대구'], 경남: ['경남', '경상남'], 부산: ['부산'], 울산: ['울산'], 제주: ['제주'],
};

/** 프로필 활동지역 자유텍스트("서울 성동구")에서 시도 추출 */
function sidoFromRegion(region?: string | null): string {
  const r = (region ?? '').trim();
  if (!r) return '';
  for (const s of SIDOS) {
    if ((ALIASES[s] ?? [s]).some((a) => r.startsWith(a) || r.includes(a))) return s;
  }
  return '';
}

function skyEmoji(sky: string, rain: number | null): string {
  if (/눈/.test(sky)) return '🌨';
  if (/소나기/.test(sky)) return '🌦';
  if (/비/.test(sky)) return '🌧';
  if (/흐림/.test(sky)) return '☁️';
  if (/구름/.test(sky)) return '⛅';
  if (/맑/.test(sky)) return '☀️';
  if (rain != null && rain >= 60) return '🌧';
  if (rain != null && rain >= 30) return '🌦';
  return '🌤';
}

/** 날씨 한 칸(7일 그리드용) */
function DayCell({ d }: { d: WDay }) {
  const empty = d.rain == null && d.tmin == null && d.tmax == null && !d.sky;
  return (
    <div
      className={`rounded-input px-1.5 py-2.5 text-center border ${d.today ? 'border-info bg-surface' : 'border-line-faint bg-surface/80'}`}
    >
      <div className={`text-[12px] font-bold ${d.today ? 'text-info' : d.weekend ? 'text-danger' : 'text-ink'}`}>
        {d.today ? '오늘' : d.dow}
      </div>
      <div className="text-[10.5px] text-text-tertiary mb-1">{d.date}</div>
      {empty ? (
        <div className="text-[11px] text-text-tertiary py-2">—</div>
      ) : (
        <>
          <div className="text-[20px] leading-none mb-1">{skyEmoji(d.sky, d.rain)}</div>
          <div className="text-[11px] text-info font-semibold">{d.rain != null ? `${d.rain}%` : '·'}</div>
          {d.today && d.cur != null ? (
            <div className="text-[11.5px] text-text-secondary mt-0.5">
              <span className="text-text-tertiary">현재 </span>{d.cur}°
            </div>
          ) : (
            <div className="text-[11.5px] text-text-secondary mt-0.5">
              {d.tmin != null ? `${d.tmin}°` : '·'}<span className="text-text-tertiary">/</span>{d.tmax != null ? `${d.tmax}°` : '·'}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function WeatherWeek({ defaultRegion, variant = 'full' }: { defaultRegion?: string | null; variant?: 'full' | 'compact' }) {
  const regionSido = useMemo(() => sidoFromRegion(defaultRegion), [defaultRegion]);
  const [sido, setSido] = useState<string>('');
  const [data, setData] = useState<WData | null>(null);
  const [air, setAir] = useState<AirData | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false); // compact: 주간예보 펼침

  // 초기 시도 결정: 저장값 > 프로필지역 > 서울
  useEffect(() => {
    let saved = '';
    try { saved = localStorage.getItem('fh_weather_sido') || ''; } catch { /* no-op */ }
    setSido(saved || regionSido || '서울');
  }, [regionSido]);

  useEffect(() => {
    if (!sido) return;
    let cancelled = false;
    setLoading(true);
    const q = encodeURIComponent(sido);
    fetch(`/api/weather?sido=${q}`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setData(d); })
      .catch(() => { if (!cancelled) setData({ configured: false }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    // 현재 대기질(미세먼지) · 실패해도 날씨엔 영향 없음
    fetch(`/api/airquality?sido=${q}`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setAir(d); })
      .catch(() => { if (!cancelled) setAir(null); });
    return () => { cancelled = true; };
  }, [sido]);

  const onPick = (v: string) => {
    setSido(v);
    try { localStorage.setItem('fh_weather_sido', v); } catch { /* no-op */ }
  };

  if (data && !data.configured) return null; // 키 미설정 → 숨김

  const days = data?.days ?? [];
  const noShortTerm = data?.configured && data.shortTerm === false;
  const regionName = data?.sido ?? sido;

  const regionPicker = (
    <label className="flex items-center gap-1.5 text-[12px] text-text-secondary">
      지역
      <select
        value={sido}
        onChange={(e) => onPick(e.target.value)}
        className="rounded-input border border-line-faint bg-surface px-2 py-1 text-[13px] font-semibold text-ink"
        aria-label="날씨 지역 선택"
      >
        {(data?.sidos ?? SIDOS).map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
    </label>
  );

  const airPills = air?.configured && (air.pm25 || air.pm10) ? (
    <>
      {air.pm25 && (
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full" style={{ background: GRADE_COLOR[air.pm25.grade] }} />
          <span className="text-ink font-semibold">초미세먼지</span>
          <span style={{ color: GRADE_COLOR[air.pm25.grade] }} className="font-bold">{air.pm25.label}</span>
          <span className="text-text-tertiary" style={{ fontVariantNumeric: 'tabular-nums' }}>{air.pm25.value}㎍</span>
        </span>
      )}
      {air.pm10 && (
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full" style={{ background: GRADE_COLOR[air.pm10.grade] }} />
          <span className="text-ink font-semibold">미세먼지</span>
          <span style={{ color: GRADE_COLOR[air.pm10.grade] }} className="font-bold">{air.pm10.label}</span>
          <span className="text-text-tertiary" style={{ fontVariantNumeric: 'tabular-nums' }}>{air.pm10.value}㎍</span>
        </span>
      )}
    </>
  ) : null;

  // ── 데일리 홈 히어로용 한 줄 밴드 ──────────────────────────────
  if (variant === 'compact') {
    const today = days.find((d) => d.today);
    const weekend = days.filter((d) => d.weekend && !d.today).slice(0, 2);
    const todayTemp = today?.cur ?? today?.tmax ?? null;
    const topGrade = Math.max(air?.pm25?.grade ?? -1, air?.pm10?.grade ?? -1);
    const airWord = topGrade >= 0 ? ['대기 좋음', '대기 보통', '대기 나쁨', '대기 매우나쁨'][topGrade] : null;

    if (loading && days.length === 0) {
      return <div className="h-[30px] rounded-input bg-surface/50 animate-pulse" aria-hidden />;
    }

    return (
      <div className="animate-fh-up">
        {/* 오늘 요약 밴드 */}
        <div className="flex items-center gap-2.5 flex-wrap text-[14px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="text-[22px] leading-none">{today ? skyEmoji(today.sky, today.rain) : '🌤'}</span>
            <span className="font-extrabold text-ink">오늘 {todayTemp != null ? `${todayTemp}°` : '—'}</span>
            {today?.rain != null && today.rain >= 30 && (
              <span className="text-info font-semibold text-[13px]">· 비 {today.rain}%</span>
            )}
          </span>
          {airWord && (
            <span
              className="inline-flex items-center gap-1 text-[12.5px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: 'var(--bg-surface)', color: GRADE_COLOR[topGrade] }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: GRADE_COLOR[topGrade] }} />
              {airWord}
            </span>
          )}
          {weekend.length > 0 && (
            <span className="inline-flex items-center gap-2 text-[13px] text-text-secondary">
              <span className="text-text-tertiary">주말</span>
              {weekend.map((d) => (
                <span key={d.date} className="inline-flex items-center gap-1">
                  <span className={d.dow === '일' || d.dow === '토' ? 'text-danger font-bold' : 'font-semibold text-ink'}>{d.dow}</span>
                  <span>{skyEmoji(d.sky, d.rain)}</span>
                  <span className="font-semibold text-ink" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {d.tmax != null ? `${d.tmax}°` : '·'}
                  </span>
                </span>
              ))}
            </span>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="ml-auto inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent-warm hover:text-accent-deep"
            aria-expanded={open}
          >
            주간예보 <span className={`transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
          </button>
        </div>

        {/* 펼침: 7일 그리드 + 지역 선택 */}
        {open && (
          <div className="mt-3 pt-3 border-t border-line-faint">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[12px] font-bold text-text-secondary">{regionName} 7일 예보 · 기상청</span>
              {regionPicker}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {days.map((d) => <DayCell key={d.date} d={d} />)}
            </div>
            {airPills && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-input bg-surface/80 border border-line-faint px-2.5 py-1.5 text-[12px]">
                <span className="text-[11px] font-bold text-text-tertiary">현재 대기질</span>
                {airPills}
              </div>
            )}
            {noShortTerm && (
              <div className="mt-2 text-[11px] text-warning">오늘·내일 상세는 기상청 단기예보 승인 후 표시됩니다.</div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── 기존 full 카드 ───────────────────────────────────────────
  return (
    <section className="card animate-fh-up" style={{ background: 'var(--info-soft, #F4F7FE)' }}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="text-[14px] font-extrabold text-ink flex items-center gap-1.5">
          🌤 내 지역 7일 날씨
          <span className="text-[11px] font-normal text-text-tertiary">기상청</span>
        </div>
        {regionPicker}
      </div>

      {loading && days.length === 0 ? (
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-[92px] rounded-input bg-surface/60 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {days.map((d) => <DayCell key={d.date} d={d} />)}
        </div>
      )}

      {air?.configured && (air.pm25 || air.pm10) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-input bg-surface/80 border border-line-faint px-2.5 py-1.5 text-[12px]">
          <span className="text-[11px] font-bold text-text-tertiary">현재 대기질</span>
          {airPills}
        </div>
      )}

      <div className="mt-2 text-[11px] text-text-tertiary">
        강수확률 · 최저/최고 기온 · {regionName} 기준.
        {noShortTerm && <span className="text-warning"> 오늘·내일 상세는 기상청 단기예보 승인 후 표시됩니다.</span>}
      </div>
    </section>
  );
}
