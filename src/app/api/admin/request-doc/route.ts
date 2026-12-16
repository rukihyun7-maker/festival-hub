import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signResubmitToken } from '@/lib/signupDocToken';

/**
 * 사업자등록증 재제출 요청 (관리자 전용)
 * POST { userId }
 * - 관리자 세션 검증 → 대상(입점 파트너·가입 심사)만 허용
 * - 서명 토큰이 담긴 재제출 링크를 생성해 대상 이메일로 발송 (로그인 불필요)
 * - RESEND_API_KEY 미설정이면 링크만 반환(발송 건너뜀)
 * 필요 env: NOTIFY_WEBHOOK_SECRET, (선택) RESEND_API_KEY, EMAIL_FROM
 */
export const dynamic = 'force-dynamic';

const APP_URL = 'https://festivalhub.co.kr';

function buildEmail(name: string, link: string) {
  const brand = '#C9622E';
  return {
    subject: '[Festival Hub] 사업자등록증 제출을 완료해 주세요',
    html: `
  <div style="background:#F6F1E7;padding:32px 0;font-family:'Apple SD Gothic Neo',-apple-system,BlinkMacSystemFont,'Malgun Gothic',sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#FFFDF8;border:1px solid #ECE3D2;border-radius:16px;overflow:hidden;">
      <div style="padding:22px 28px;border-bottom:1px solid #F0E9DA;">
        <span style="font-size:17px;font-weight:800;color:#1A140C;">Festival&nbsp;Hub</span>
      </div>
      <div style="padding:28px;">
        <div style="font-size:19px;font-weight:800;color:#1A140C;margin-bottom:10px;">서류 제출을 완료해 주세요</div>
        <p style="font-size:14px;color:#4A4436;line-height:1.75;margin:0 0 18px;">
          <b>${name}</b>님, 가입 심사에 필요한 <b>사업자등록증</b>이 접수되지 않았습니다.
          아래 버튼을 눌러 파일을 제출하시면 심사가 이어집니다. 로그인은 필요하지 않습니다.
        </p>
        <a href="${link}" style="display:inline-block;background:${brand};color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">사업자등록증 제출하기</a>
        <p style="font-size:12px;color:#9A9182;line-height:1.7;margin:18px 0 0;">
          링크는 7일간 유효합니다. 기간이 지나면 담당자에게 재요청을 받아 주세요.
        </p>
      </div>
      <div style="padding:18px 28px;border-top:1px solid #F0E9DA;color:#9A9182;font-size:11px;line-height:1.6;">
        본 메일은 발신 전용입니다 · Festival Hub · <a href="${APP_URL}" style="color:#9A9182;">${APP_URL.replace('https://', '')}</a>
      </div>
    </div>
  </div>`,
  };
}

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
    .from('profiles').select('email, name, business_name, role, status').eq('id', userId).maybeSingle();
  if (!target) return NextResponse.json({ error: '대상을 찾을 수 없습니다' }, { status: 404 });
  if (target.role !== 'seller') return NextResponse.json({ error: '입점 파트너만 재요청할 수 있습니다' }, { status: 400 });
  if (target.status !== '가입 심사') return NextResponse.json({ error: '가입 심사 상태의 계정만 재요청할 수 있습니다' }, { status: 400 });
  if (!target.email) return NextResponse.json({ error: '대상 이메일을 찾을 수 없습니다' }, { status: 404 });

  let link: string;
  try {
    link = `${APP_URL}/submit-doc?t=${encodeURIComponent(signResubmitToken(userId))}`;
  } catch {
    return NextResponse.json({ error: '서명 시크릿(NOTIFY_WEBHOOK_SECRET)이 설정되지 않았습니다' }, { status: 500 });
  }

  const key = process.env.RESEND_API_KEY;
  if (!key) return NextResponse.json({ ok: true, skipped: true, link, note: 'RESEND_API_KEY 미설정 — 메일 미발송' });

  const from = process.env.EMAIL_FROM || 'Festival Hub <noreply@festivalhub.co.kr>';
  const name = target.business_name || target.name || '회원';
  const { subject, html } = buildEmail(name, link);

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [target.email], subject, html }),
  });
  const j = await r.json().catch(() => ({} as { message?: string; id?: string }));
  if (!r.ok) return NextResponse.json({ error: 'Resend 발송 실패: ' + (j?.message || r.status) }, { status: 502 });

  return NextResponse.json({ ok: true, id: j?.id });
}
