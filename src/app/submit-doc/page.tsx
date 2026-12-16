'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

/**
 * 사업자등록증 재제출 (공개 · 토큰 링크)
 * 관리자 '서류 재요청' 메일의 링크(/submit-doc?t=...)로 진입.
 * 로그인 없이 서명 토큰으로 파일 1건을 제출한다. (서버에서 토큰·상태 재검증)
 */

type Phase = 'idle' | 'uploading' | 'done' | 'error';

const MAX = 10 * 1024 * 1024;

export default function SubmitDocPage() {
  const [token, setToken] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [msg, setMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const t = new URLSearchParams(window.location.search).get('t');
      setToken(t);
    } catch { setToken(null); }
  }, []);

  function pick(f: File | null) {
    setMsg(null);
    if (!f) { setFile(null); return; }
    if (f.size === 0) { setMsg('빈 파일입니다. 다른 파일을 선택해 주세요.'); setFile(null); return; }
    if (f.size > MAX) { setMsg('파일이 너무 큽니다. 최대 10MB까지 업로드할 수 있습니다.'); setFile(null); return; }
    const ok = /\.(png|jpe?g|pdf|webp|heic)$/i.test(f.name);
    if (!ok) { setMsg('이미지(JPG, PNG) 또는 PDF 파일만 올릴 수 있습니다.'); setFile(null); return; }
    setFile(f);
  }

  async function submit() {
    if (!token) { setMsg('유효하지 않은 접근입니다. 안내 메일의 링크로 다시 들어와 주세요.'); return; }
    if (!file) { setMsg('먼저 사업자등록증 파일을 선택해 주세요.'); return; }
    setPhase('uploading');
    setMsg(null);
    try {
      const fd = new FormData();
      fd.set('token', token);
      fd.set('file', file);
      const r = await fetch('/api/documents/resubmit', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({} as { error?: string }));
      if (!r.ok) { setPhase('error'); setMsg(j?.error || '제출에 실패했습니다. 잠시 후 다시 시도해 주세요.'); return; }
      setPhase('done');
    } catch {
      setPhase('error');
      setMsg('네트워크 오류로 제출에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }

  if (phase === 'done') {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-page">
        <div className="card w-full max-w-[440px] text-center">
          <div className="text-[40px] mb-3">✓</div>
          <div className="t-section mb-2">사업자등록증이 제출되었습니다</div>
          <div className="t-sub mb-5">
            담당자가 서류를 확인한 뒤 가입 심사를 진행합니다. 결과는 가입하신 이메일로 안내드립니다.
          </div>
          <Link href="/" className="btn-secondary inline-flex">홈으로</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-page">
      <div className="card w-full max-w-[440px]">
        <div className="t-section mb-1">사업자등록증 제출</div>
        <div className="t-sub mb-5">
          가입 심사에 필요한 사업자등록증을 올려 주세요. 이미지(JPG, PNG) 또는 PDF, 최대 10MB.
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf,.heic"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={phase === 'uploading'}
          className="w-full flex items-center gap-3 p-3 rounded-input border border-line text-left hover:border-ink transition-colors"
          style={{ background: 'var(--surface, #fff)' }}
        >
          <span className="btn-secondary text-[12px] py-1.5 px-3 shrink-0">파일 선택</span>
          <span className="text-[13px] text-text-secondary truncate">
            {file ? file.name : '선택된 파일 없음'}
          </span>
        </button>

        {msg && (
          <div className="text-[12.5px] text-danger leading-relaxed mt-3">{msg}</div>
        )}

        <button
          type="button"
          onClick={submit}
          disabled={phase === 'uploading' || !file}
          className="btn-primary w-full mt-5 disabled:opacity-50"
        >
          {phase === 'uploading' ? '제출 중…' : '제출하기'}
        </button>

        <div className="text-[11.5px] text-text-tertiary leading-relaxed mt-4">
          이 링크는 관리자가 보낸 재제출 요청용이며 일정 기간 뒤 만료됩니다. 링크가 만료되었다면 담당자에게 재요청을 받아 주세요.
        </div>
      </div>
    </main>
  );
}
