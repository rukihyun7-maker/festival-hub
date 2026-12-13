/**
 * Festival Hub · Supabase 서버 조회 헬퍼
 * server component(SSR)에서 초기 데이터를 미리 불러와 클라이언트에 seed하는 용도.
 * events 조회는 공개(RLS)라 사용자 컨텍스트 없이도 안전하게 읽힌다.
 * 목록용은 무거운 JSONB(site_details/recruit_slots/required_docs)와 장문 description을
 * 제외한 경량 컬럼만 선택해 전송량을 줄인다. (상세는 전체 컬럼)
 */
import 'server-only';
import { createClient } from './server';
import type { EventRow } from '@/lib/types';

// 목록 카드·정렬·필터에서 실제로 쓰는 컬럼만 (무거운 JSONB/장문 제외)
const LIST_COLUMNS =
  'id, owner_id, name, category, organizer, start_date, end_date, region, address, capacity, visitors, fee, fee_rate, deadline, status, kind, source, review_status, contact_hidden, demand_score, demand_tags, lat, lng, created_at';

/**
 * 이벤트 목록 초기 데이터(SSR seed). 클라이언트 fetchEvents의 기본 조회와 동일 조건
 * (open/upcoming + 승인됨), 최신 등록순. 검색/필터/정렬은 클라이언트가 이어받는다.
 */
export async function fetchEventsListSSR(): Promise<EventRow[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('events')
    .select(LIST_COLUMNS)
    .in('status', ['open', 'upcoming']);
  if (error) throw error;
  return ((data ?? []) as unknown as EventRow[])
    .filter((e) => (e.review_status ?? 'approved') === 'approved')
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** 이벤트 상세 초기 데이터(SSR seed). 공개 조회. */
export async function fetchEventByIdSSR(id: string): Promise<EventRow | null> {
  const supabase = createClient();
  const { data, error } = await supabase.from('events').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as EventRow) ?? null;
}
