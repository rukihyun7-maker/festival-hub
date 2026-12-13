'use client';

/**
 * 라우트 에러 경계 · 디자인 시스템 v2.1
 * 개별 페이지 렌더/데이터 오류를 잡아 안내 + 재시도 UI를 보여주고 Sentry로 자동 보고.
 * 레이아웃(상단 내비 등)은 유지된 채 본문만 교체된다.
 */
import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="min-h-screen bg-page text-ink">
      <div className="container-app py-16 md:py-24">
        <div className="card max-w-[480px] mx-auto text-center">
          <div
            className="w-12 h-12 rounded-[14px] mx-auto mb-5 flex items-center justify-center text-[22px] font-extrabold text-ink"
            style={{ background: 'var(--warning-bg, #FFF3C4)' }}
          >
            !
          </div>
          <h1 className="text-[20px] font-extrabold tracking-[-0.02em] mb-2">
            화면을 불러오지 못했습니다
          </h1>
          <p className="text-[14px] text-text-secondary leading-[1.65] mb-6">
            일시적인 문제일 수 있습니다. 다시 시도하거나 홈으로 이동해 주세요.
            문제가 반복되면 잠시 후 다시 접속해 주세요.
          </p>
          <div className="flex gap-2 justify-center flex-wrap">
            <button onClick={() => reset()} className="btn-primary">
              다시 시도
            </button>
            <Link href="/" className="btn-secondary">
              홈으로
            </Link>
          </div>
          {error?.digest && (
            <div className="mt-4 text-[11px] text-text-tertiary">
              오류 코드 {error.digest}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
