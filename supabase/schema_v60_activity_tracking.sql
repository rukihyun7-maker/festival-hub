-- ============================================
-- Festival Hub · v60 입점 파트너 사용 현황 추적 + 미로그인 독려
--  - profiles.last_active_at     : 로그인 시 갱신 (실제 접속 기록)
--  - profiles.inactive_nudged_at : 미로그인 독려 메일 마지막 발송 시각 (중복 방지)
-- 적용: Supabase SQL Editor에서 1회 실행 (idempotent)
-- ============================================

alter table public.profiles
  add column if not exists last_active_at timestamptz,
  add column if not exists inactive_nudged_at timestamptz;

-- 미로그인 대상 조회(크론)용 인덱스
create index if not exists idx_profiles_activity
  on public.profiles (role, status, last_active_at);
