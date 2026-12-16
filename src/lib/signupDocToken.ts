import 'server-only';
import crypto from 'crypto';

/**
 * 가입 심사 중 서류(사업자등록증) 재제출 링크용 서명 토큰.
 * 로그인 없이 안전하게 업로드 1건을 허용하기 위한 HMAC 토큰이다.
 * 서버 전용 · 시크릿: NOTIFY_WEBHOOK_SECRET (프로덕션/프리뷰에 이미 설정됨)
 */

const KIND = 'business_reg' as const;
export type ResubmitKind = typeof KIND;

function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Buffer {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

function secret(): string {
  const s = process.env.NOTIFY_WEBHOOK_SECRET;
  if (!s) throw new Error('NOTIFY_WEBHOOK_SECRET 미설정');
  return s;
}

/** uid 대상 재제출 토큰 발급 (기본 7일 유효) */
export function signResubmitToken(uid: string, ttlDays = 7): string {
  const exp = Date.now() + ttlDays * 86400_000;
  const payload = b64url(Buffer.from(JSON.stringify({ u: uid, k: KIND, e: exp })));
  const sig = b64url(crypto.createHmac('sha256', secret()).update(payload).digest());
  return `${payload}.${sig}`;
}

/** 토큰 검증 → 유효하면 { uid, kind }, 아니면 null (만료·위조 포함) */
export function verifyResubmitToken(token: string): { uid: string; kind: ResubmitKind } | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = b64url(crypto.createHmac('sha256', secret()).update(payload).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const obj = JSON.parse(fromB64url(payload).toString('utf8')) as { u?: string; k?: string; e?: number };
    if (!obj.u || obj.k !== KIND || typeof obj.e !== 'number') return null;
    if (Date.now() > obj.e) return null;
    return { uid: obj.u, kind: KIND };
  } catch {
    return null;
  }
}
