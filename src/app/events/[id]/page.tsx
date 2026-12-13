/**
 * 이벤트 상세 · 서버 컴포넌트 래퍼(SSR)
 * 공개 데이터인 이벤트 본문을 서버에서 미리 불러와 초기 HTML에 담는다(빠른 첫 표시).
 * 사용자별 로직(프로필·서류·신청·관심)은 클라이언트 컴포넌트가 그대로 처리한다.
 * SSR 조회가 실패하면 initialEvent 없이 렌더 → 클라이언트가 기존 방식으로 폴백 조회.
 */
import EventDetailClient from './EventDetailClient';
import { fetchEventByIdSSR } from '@/lib/supabase/queries.server';
import type { EventRow } from '@/lib/types';

export default async function EventDetailPage({ params }: { params: { id: string } }) {
  let initialEvent: EventRow | null = null;
  try {
    initialEvent = await fetchEventByIdSSR(params.id);
  } catch {
    initialEvent = null; // 서버 조회 실패 시 클라이언트 폴백
  }
  return <EventDetailClient id={params.id} initialEvent={initialEvent} />;
}
