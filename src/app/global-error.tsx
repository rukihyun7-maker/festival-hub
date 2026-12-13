'use client';

/**
 * 전역 에러 경계 · 디자인 시스템 v2.1 (웜페이퍼 · 옐로우 CTA)
 * 루트 레이아웃까지 깨지는 치명 오류를 잡아 깨진 화면 대신 안내 화면을 보여주고,
 * 동시에 Sentry로 자동 보고한다. (배포 스큐 등 프레임워크 레벨 오류 포함)
 */
import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

export default function GlobalError({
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
    <html lang="ko">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#FBF9F4',
          color: '#14120E',
          fontFamily:
            "'Wanted Sans Variable','Pretendard',system-ui,-apple-system,sans-serif",
          padding: '24px',
        }}
      >
        <div style={{ maxWidth: 420, width: '100%', textAlign: 'center' }}>
          <div
            style={{
              width: 48,
              height: 48,
              margin: '0 auto 20px',
              borderRadius: 14,
              background: '#FFF3C4',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 22,
              fontWeight: 800,
              color: '#14120E',
            }}
          >
            !
          </div>
          <h1
            style={{
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              margin: '0 0 8px',
            }}
          >
            일시적인 문제가 발생했습니다
          </h1>
          <p
            style={{
              fontSize: 14,
              lineHeight: 1.65,
              color: '#6B6558',
              margin: '0 0 24px',
            }}
          >
            화면을 새로 불러오면 대부분 해결됩니다. 문제가 계속되면 잠시 후 다시
            시도해 주세요.
          </p>
          <button
            onClick={() => reset()}
            style={{
              appearance: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 15,
              fontWeight: 800,
              color: '#14120E',
              background: '#FFC800',
              boxShadow: '0 2px 0 #C99F00',
              borderRadius: 10,
              padding: '12px 24px',
              fontFamily: 'inherit',
            }}
          >
            새로고침
          </button>
          {error?.digest && (
            <div style={{ marginTop: 16, fontSize: 11, color: '#B5AC98' }}>
              오류 코드 {error.digest}
            </div>
          )}
        </div>
      </body>
    </html>
  );
}
