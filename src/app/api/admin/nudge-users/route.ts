import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { buildInactiveNudgeEmail } from '@/lib/inactiveNudgeEmail';

/**
 * 관리자 독려 메일 일괄 발송 (여러 명 선택)
 * - 관리자 세션 검증(role='admin')
 * - 대상: role='seller' + email 보유만 발송, 나머지는 skip
 * - 발송 성공분만 inactive_nudged_at 기록
 * 필요 env: SUPABASE_SERVICE_ROLE_KEY, (선택) RESEND_API_KEY, EMAIL_FROM
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: '로그인이 필요합니다' }, { status: 401 });

  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (me?.role !== 'admin') return NextResponse.json({ error: '관리자만 가능합니다' }, { status: 403 });

  let body: { userIds?: string[] } = {};
  try { body = await req.json(); } catch { /* no body */ }
  const ids = Array.isArray(body.userIds) ? [...new Set(body.userIds.filter((x) => typeof x === 'string'))] : [];
  if (ids.length === 0) return NextResponse.json({ error: '선택된 대상이 없습니다' }, { status: 400 });
  if (ids.length > 200) return NextResponse.json({ error: '한 번에 최대 200명까지 발송할 수 있습니다' }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !svc) return NextResponse.json({ error: 'env 미설정' }, { status: 500 });
  const admin = createAdminClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: rows, error } = await admin
    .from('profiles')
    .select('id, email, name, business_name, role, last_active_at, created_at')
    .in('id', ids);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const key = process.env.RESEND_API_KEY;
  if (!key) return NextResponse.json({ ok: true, note: '메일이 발송되지 않았습니다. (RESEND_API_KEY 미설정)' });
  const from = process.env.EMAIL_FROM || 'Festival Hub <noreply@festivalhub.co.kr>';

  const now = Date.now();
  let sent = 0, skipped = 0, failed = 0;

  for (const p of rows ?? []) {
    if (p.role !== 'seller' || !p.email) { skipped++; continue; }
    const lastDays = p.last_active_at ? Math.floor((now - new Date(p.last_active_at).getTime()) / 86400000) : null;
    const joinedDays = p.created_at ? Math.floor((now - new Date(p.created_at).getTime()) / 86400000) : null;
    const { subject, html } = buildInactiveNudgeEmail(p.business_name ?? p.name ?? '파트너', { lastDays, joinedDays });
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: p.email, subject, html }),
      });
      if (!r.ok) { failed++; continue; }
    } catch { failed++; continue; }
    await admin.from('profiles').update({ inactive_nudged_at: new Date().toISOString() }).eq('id', p.id);
    sent++;
  }

  return NextResponse.json({ ok: true, sent, skipped, failed });
}
