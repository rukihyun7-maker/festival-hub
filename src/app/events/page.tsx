/**
 * 이벤트 목록 · 서버 컴포넌트 래퍼(SSR)
 * 공개 데이터인 이벤트 목록을 서버에서 미리 불러와 초기 HTML에 담고(빠른 첫 표시),
 * 클라이언트 컴포넌트가 검색·필터·정렬 등 상호작용을 이어받는다.
 * SSR 조회가 실패하면 initialEvents 없이 렌더 → 클라이언트가 기존 방식으로 폴백 조회.
 */
import EventsListClient from './EventsListClient';
import { fetchEventsListSSR } from '@/lib/supabase/queries.server';
import type { EventRow } from '@/lib/types';

export default async function EventsPage() {
  let initialEvents: EventRow[] | undefined;
  try {
    initialEvents = await fetchEventsListSSR();
  } catch {
    initialEvents = undefined; // 서버 조회 실패 시 클라이언트 폴백
  }
  return <EventsListClient initialEvents={initialEvents} />;
}
