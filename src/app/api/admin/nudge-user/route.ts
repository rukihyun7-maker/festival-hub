import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { buildInactiveNudgeEmail } from '@/lib/inactiveNudgeEmail';

/**
 * 관리자 단건 미로그인 독려 메일 발송
 * - 관리자 세션 검증(role='admin')
 * - 대상: role='seller' + email 보유
 * - RESEND로 발송 후 profiles.inactive_nudged_at 기록
 * 필요 env: SUPABASE_SERVICE_ROLE_KEY, (선택) RESEND_API_KEY, EMAIL_FROM
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: '로그인이 필요합니다' }, { status: 401 });

  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (me?.role !== 'admin') return NextResponse.json({ error: '관리자만 가능합니다' }, { status: 403 });

  let body: { userId?: string } = {};
  try { body = await req.json(); } catch { /* no body */ }
  const userId = body.userId;
  if (!userId) return NextResponse.json({ error: '잘못된 요청' }, { status: 400 });

  const { data: target } = await supabase
    .from('profiles').select('email, name, business_name, role, last_active_at, created_at').eq('id', userId).maybeSingle();
  if (!target) return NextResponse.json({ error: '대상을 찾을 수 없습니다' }, { status: 404 });
  if (target.role !== 'seller') return NextResponse.json({ error: '입점 파트너만 발송할 수 있습니다' }, { status: 400 });
  if (!target.email) return NextResponse.json({ error: '대상 이메일을 찾을 수 없습니다' }, { status: 404 });

  const key = process.env.RESEND_API_KEY;
  if (!key) return NextResponse.json({ ok: true, skipped: true, note: 'RESEND_API_KEY 미설정 — 메일 미발송' });

  const from = process.env.EMAIL_FROM || 'Festival Hub <noreply@festivalhub.co.kr>';
  const nowMs = Date.now();
  const lastDays = target.last_active_at ? Math.floor((nowMs - new Date(target.last_active_at).getTime()) / 86400000) : null;
  const joinedDays = target.created_at ? Math.floor((nowMs - new Date(target.created_at).getTime()) / 86400000) : null;
  const { subject, html } = buildInactiveNudgeEmail(target.business_name ?? target.name ?? '파트너', { lastDays, joinedDays });

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: target.email, subject, html }),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    return NextResponse.json({ error: '메일 발송 실패: ' + (t || r.status) }, { status: 502 });
  }

  // 기록은 서비스롤로(관리자가 타인 행 업데이트 → RLS 우회 필요)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && svc) {
    const admin = createAdminClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
    await admin.from('profiles').update({ inactive_nudged_at: new Date().toISOString() }).eq('id', userId);
  }

  return NextResponse.json({ ok: true });
}
