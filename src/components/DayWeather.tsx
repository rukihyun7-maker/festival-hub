'use client';

import { useEffect, useState } from 'react';

/**
 * 선택한 날짜의 날씨 밴드 (캘린더 일자 리스트 상단)
 * - 기상청 단기+중기예보(/api/weather?sido=) 재사용 · 오늘~+6일만 제공
 * - 범위 밖(지난 날짜·+7일 이후) 또는 키 미설정 시 조용히 안내/숨김
 * - 지역: 캘린더 지역 필터값을 시도로 보정, 사용자가 선택으로 변경 가능
 * - 디자인 가이드 준수: OS 이모지 대신 인라인 SVG 아이콘 사용
 */

type WDay = {
  date: string; dow: string; today: boolean; weekend: boolean;
  rain: number | null; tmin: number | null; tmax: number | null; sky: string; cur: number | null;
};
type WData = { configured: boolean; sido?: string; sidos?: string[]; days?: WDay[] };

function resolveSido(region: string | undefined, sidos: string[]): string {
  const r = (region ?? '').trim();
  if (!r || r === '전체') return '';
  if (sidos.includes(r)) return r;
  const hit = sidos.find((s) => s.split('·').some((part) => r.startsWith(part) || part.startsWith(r) || r.includes(part)));
  return hit ?? '';
}

type Kind = 'snow' | 'rain' | 'shower' | 'cloudy' | 'partly' | 'clear';
function skyKind(sky: string, rain: number | null): Kind {
  if (/눈/.test(sky)) return 'snow';
  if (/소나기/.test(sky)) return 'shower';
  if (/비/.test(sky)) return 'rain';
  if (/흐림/.test(sky)) return 'cloudy';
  if (/구름/.test(sky)) return 'partly';
  if (/맑/.test(sky)) return 'clear';
  if (rain != null && rain >= 60) return 'rain';
  return 'clear';
}

function SkyIcon({ kind }: { kind: Kind }) {
  const sun = '#F2A93B';
  const cloud = '#AEB4BE';
  const drop = '#6E8FD6';
  const common = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none' } as const;
  if (kind === 'clear') return (
    <svg {...common}><circle cx="12" cy="12" r="5" fill={sun} /><g stroke={sun} strokeWidth="1.8" strokeLinecap="round"><line x1="12" y1="2" x2="12" y2="4.5" /><line x1="12" y1="19.5" x2="12" y2="22" /><line x1="2" y1="12" x2="4.5" y2="12" /><line x1="19.5" y1="12" x2="22" y2="12" /><line x1="4.9" y1="4.9" x2="6.7" y2="6.7" /><line x1="17.3" y1="17.3" x2="19.1" y2="19.1" /><line x1="4.9" y1="19.1" x2="6.7" y2="17.3" /><line x1="17.3" y1="6.7" x2="19.1" y2="4.9" /></g></svg>
  );
  if (kind === 'partly') return (
    <svg {...common}><circle cx="8.5" cy="9" r="3.6" fill={sun} /><path d="M7 18h9.5a3.4 3.4 0 0 0 .2-6.8 4.6 4.6 0 0 0-8.9 1.2A3.3 3.3 0 0 0 7 18z" fill={cloud} /></svg>
  );
  if (kind === 'cloudy') return (
    <svg {...common}><path d="M6.5 18h10a3.7 3.7 0 0 0 .2-7.4 5 5 0 0 0-9.7 1.3A3.6 3.6 0 0 0 6.5 18z" fill={cloud} /></svg>
  );
  if (kind === 'snow') return (
    <svg {...common}><path d="M6.5 15h10a3.6 3.6 0 0 0 .2-7.2 5 5 0 0 0-9.7 1.3A3.5 3.5 0 0 0 6.5 15z" fill={cloud} /><g fill={drop}><circle cx="9" cy="19" r="1.1" /><circle cx="12" cy="20.5" r="1.1" /><circle cx="15" cy="19" r="1.1" /></g></svg>
  );
  // rain / shower
  return (
    <svg {...common}><path d="M6.5 14h10a3.6 3.6 0 0 0 .2-7.2 5 5 0 0 0-9.7 1.3A3.5 3.5 0 0 0 6.5 14z" fill={cloud} /><g stroke={drop} strokeWidth="1.8" strokeLinecap="round"><line x1="9" y1="17" x2="8" y2="20" /><line x1="12.5" y1="17" x2="11.5" y2="20.5" /><line x1="16" y1="17" x2="15" y2="20" /></g></svg>
  );
}

export default function DayWeather({ year, month0, day, region }: { year: number; month0: number; day: number; region?: string }) {
  const [sido, setSido] = useState<string>('');
  const [touched, setTouched] = useState(false);
  const [data, setData] = useState<WData | null>(null);
  const [loading, setLoading] = useState(false);

  // 지역 필터 변경 시, 사용자가 직접 바꾸기 전까지는 필터값을 따라감
  useEffect(() => {
    if (touched) return;
    if (!data?.sidos?.length) return;
    setSido(resolveSido(region, data.sidos) || data.sido || '서울');
  }, [region, data, touched]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/weather${sido ? `?sido=${encodeURIComponent(sido)}` : ''}`);
        const j = (await r.json()) as WData;
        if (!cancelled) setData(j);
      } catch {
        if (!cancelled) setData({ configured: false });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [sido]);

  // 선택 날짜가 오늘로부터 며칠 뒤인지 (0~6만 예보 제공)
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(year, month0, day); target.setHours(0, 0, 0, 0);
  const offset = Math.round((target.getTime() - today.getTime()) / 86400000);
  const inRange = offset >= 0 && offset <= 6;

  if (data && data.configured === false) return null; // 키 미설정 → 숨김

  if (!inRange) {
    return (
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-input mb-3" style={{ background: 'var(--surface-soft, #F4F2EC)' }}>
        <span className="text-[12.5px] text-text-tertiary">
          날씨 예보는 오늘부터 7일 이내 날짜만 표시됩니다.
        </span>
      </div>
    );
  }

  const d = data?.days?.[offset] ?? null;
  const empty = !d || (d.rain == null && d.tmin == null && d.tmax == null && !d.sky);

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-input mb-3" style={{ background: 'var(--info-soft, #F4F7FE)' }}>
      <div className="flex items-center gap-3 min-w-0">
        {loading && !d ? (
          <span className="text-[12.5px] text-text-tertiary">날씨 불러오는 중…</span>
        ) : empty ? (
          <span className="text-[12.5px] text-text-tertiary">이 날짜의 예보가 아직 준비되지 않았습니다.</span>
        ) : (
          <>
            <SkyIcon kind={skyKind(d!.sky, d!.rain)} />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-[14px] font-extrabold text-ink">
                  {d!.tmax != null ? `${d!.tmax}°` : '—'}
                  <span className="text-text-tertiary font-bold"> / {d!.tmin != null ? `${d!.tmin}°` : '—'}</span>
                </span>
                {d!.sky && <span className="text-[12.5px] font-semibold text-text-secondary">{d!.sky}</span>}
              </div>
              <div className="text-[11.5px] text-text-secondary mt-0.5">
                {d!.rain != null ? `강수확률 ${d!.rain}%` : '강수확률 정보 없음'}
                {offset === 0 && d!.cur != null ? ` · 현재 ${d!.cur}°` : ''}
              </div>
            </div>
          </>
        )}
      </div>

      {data?.sidos?.length ? (
        <select
          value={sido}
          onChange={(e) => { setTouched(true); setSido(e.target.value); }}
          className="text-[12px] font-semibold text-ink rounded-input border border-line bg-transparent py-1.5 pl-2.5 pr-1.5 shrink-0"
          aria-label="날씨 지역 선택"
        >
          {data.sidos.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      ) : null}
    </div>
  );
}
