import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

/**
 * 미로그인 사용 독려 · Vercel Cron 매일 호출
 * role='seller' + status='정상' 파트너 중 마지막 접속(last_active_at, 없으면 created_at 기준)이
 * INACTIVE_DAYS 이상 지난 계정에 독려 메일 1회 발송 → inactive_nudged_at 기록.
 * 같은 사람에게 INACTIVE_DAYS 주기 안에서는 다시 보내지 않음(중복 방지).
 * 인증: Authorization: Bearer <CRON_SECRET> 또는 ?key=<CRON_SECRET>
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const INACTIVE_DAYS = 15;
const APP_URL = 'https://festivalhub.co.kr';

function buildEmail(name: string, days: number | null) {
  const brand = '#C9622E';
  const when = days == null ? '가입 후 아직 한 번도' : `${days}일째`;
  return {
    subject: '[Festival Hub] 오랜만이에요, 새 행사 소식이 기다리고 있어요',
    html: `
  <div style="background:#F6F1E7;padding:32px 0;font-family:'Apple SD Gothic Neo',-apple-system,BlinkMacSystemFont,'Malgun Gothic',sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#FFFDF8;border:1px solid #ECE3D2;border-radius:16px;overflow:hidden;">
      <div style="padding:22px 28px;border-bottom:1px solid #F0E9DA;">
        <span style="font-size:17px;font-weight:800;color:#1A140C;">Festival&nbsp;Hub</span>
      </div>
      <div style="padding:28px;">
        <div style="font-size:19px;font-weight:800;color:#1A140C;margin-bottom:10px;">새 행사가 기다리고 있어요</div>
        <p style="font-size:14px;color:#4A4436;line-height:1.75;margin:0 0 18px;">
          <b>${name}</b>님, ${when} 접속하지 않으셨어요.
          그동안 새로 열린 행사와 모집 공고가 쌓였습니다. 로그인해서 참여할 자리를 확인해 보세요.
        </p>
        <a href="${APP_URL}/events" style="display:inline-block;background:${brand};color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">행사 보러 가기</a>
        <p style="font-size:12px;color:#9A9182;line-height:1.7;margin:18px 0 0;">
          알림이 불필요하시면 로그인 후 설정에서 조정하실 수 있습니다.
        </p>
      </div>
      <div style="padding:18px 28px;border-top:1px solid #F0E9DA;color:#9A9182;font-size:11px;line-height:1.6;">
        본 메일은 발신 전용입니다 · Festival Hub · <a href="${APP_URL}" style="color:#9A9182;">${APP_URL.replace('https://', '')}</a>
      </div>
    </div>
  </div>`,
  };
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  const keyParam = new URL(req.url).searchParams.get('key');
  if (!secret || (auth !== `Bearer ${secret}` && keyParam !== secret)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !svc) return NextResponse.json({ error: 'env 미설정' }, { status: 500 });

  const admin = createAdminClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });

  const now = Date.now();
  const cutoffMs = now - INACTIVE_DAYS * 86400000;

  const { data: rows, error } = await admin
    .from('profiles')
    .select('id, email, name, business_name, last_active_at, inactive_nudged_at, created_at')
    .eq('role', 'seller')
    .eq('status', '정상');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const mailKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Festival Hub <noreply@festivalhub.co.kr>';

  let nudged = 0;
  let skippedNoMail = 0;
  const candidates: string[] = [];

  for (const p of rows ?? []) {
    const reference = p.last_active_at ?? p.created_at;
    const refMs = reference ? new Date(reference).getTime() : 0;
    if (refMs > cutoffMs) continue; // 최근 활동 → 제외

    // 최근 INACTIVE_DAYS 안에 이미 독려했으면 제외(중복 방지)
    const nudgedMs = p.inactive_nudged_at ? new Date(p.inactive_nudged_at).getTime() : 0;
    if (nudgedMs > cutoffMs) continue;

    if (!p.email) { candidates.push(p.id); continue; }
    const days = p.last_active_at ? Math.floor((now - new Date(p.last_active_at).getTime()) / 86400000) : null;

    if (!mailKey) { skippedNoMail++; candidates.push(p.id); continue; }

    const { subject, html } = buildEmail(p.business_name ?? p.name ?? '파트너', days);
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${mailKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: p.email, subject, html }),
      });
      if (!r.ok) continue; // 실패 시 inactive_nudged_at 미기록 → 다음 회차 재시도
    } catch { continue; }

    await admin.from('profiles').update({ inactive_nudged_at: new Date().toISOString() }).eq('id', p.id);
    nudged++;
  }

  return NextResponse.json({
    ok: true,
    threshold_days: INACTIVE_DAYS,
    scanned: rows?.length ?? 0,
    nudged,
    ...(mailKey ? {} : { skipped_no_mail: skippedNoMail, note: 'RESEND_API_KEY 미설정 — 메일 미발송', candidates }),
  });
}
