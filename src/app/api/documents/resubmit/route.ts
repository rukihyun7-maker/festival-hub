import { NextResponse } from 'next/server';
import { createClient as createAdmin } from '@supabase/supabase-js';
import { verifyResubmitToken } from '@/lib/signupDocToken';

/**
 * 서명 토큰 기반 사업자등록증 재제출 (로그인 불필요)
 * POST multipart: token, file
 * - 토큰 검증(위조·만료 차단) → 대상이 입점 파트너·가입 심사일 때만 업로드
 * - 서비스롤로 documents 버킷 업로드 + 기록
 * 필요 env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NOTIFY_WEBHOOK_SECRET
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !svc) return NextResponse.json({ error: 'env 미설정' }, { status: 500 });

  let form: FormData;
  try { form = await req.formData(); } catch { return NextResponse.json({ error: '잘못된 요청' }, { status: 400 }); }

  const token = String(form.get('token') ?? '');
  const file = form.get('file');

  let v: ReturnType<typeof verifyResubmitToken> = null;
  try { v = verifyResubmitToken(token); } catch { return NextResponse.json({ error: '서버 설정 오류' }, { status: 500 }); }
  if (!v) return NextResponse.json({ error: '링크가 만료되었거나 유효하지 않습니다. 담당자에게 재요청을 받아 주세요.' }, { status: 403 });

  if (!(file instanceof File)) return NextResponse.json({ error: '파일을 선택해 주세요' }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: '빈 파일입니다' }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: '파일이 너무 큽니다 (최대 10MB)' }, { status: 400 });

  const admin = createAdmin(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: prof } = await admin.from('profiles').select('role, status').eq('id', v.uid).maybeSingle();
  if (!prof) return NextResponse.json({ error: '대상을 찾을 수 없습니다' }, { status: 404 });
  if (prof.role !== 'seller') return NextResponse.json({ error: '입점 파트너 계정이 아닙니다' }, { status: 403 });
  if (prof.status !== '가입 심사') return NextResponse.json({ error: '이미 처리된 계정입니다. 추가 제출이 필요 없습니다.' }, { status: 409 });

  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const path = `${v.uid}/business_reg/${Date.now()}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());
  const { error: upErr } = await admin.storage.from('documents').upload(path, buf, { contentType: file.type || undefined, upsert: false });
  if (upErr) return NextResponse.json({ error: '업로드 실패: ' + upErr.message }, { status: 502 });

  const { error: dErr } = await admin.from('documents').upsert(
    { seller_id: v.uid, kind: 'business_reg', file_name: file.name, file_url: path, status: 'pending' },
    { onConflict: 'seller_id,kind' },
  );
  if (dErr) return NextResponse.json({ error: '문서 기록 실패: ' + dErr.message }, { status: 502 });

  return NextResponse.json({ ok: true });
}
