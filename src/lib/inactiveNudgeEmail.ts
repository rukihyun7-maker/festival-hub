/**
 * 미로그인 독려 메일 본문 (크론 자동 발송 · 관리자 단건 발송 공용)
 */
export const NUDGE_APP_URL = 'https://festivalhub.co.kr';

export function buildInactiveNudgeEmail(name: string, days: number | null) {
  const brand = '#C9622E';
  const when = days == null ? '가입 후 아직 한 번도' : `${days}일째`;
  return {
    subject: '[Festival Hub] 오랜만이에요, 다양한 소식이 기다리고 있어요',
    html: `
  <div style="background:#F6F1E7;padding:32px 0;font-family:'Apple SD Gothic Neo',-apple-system,BlinkMacSystemFont,'Malgun Gothic',sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#FFFDF8;border:1px solid #ECE3D2;border-radius:16px;overflow:hidden;">
      <div style="padding:22px 28px;border-bottom:1px solid #F0E9DA;">
        <span style="font-size:17px;font-weight:800;color:#1A140C;">Festival&nbsp;Hub</span>
      </div>
      <div style="padding:28px;">
        <div style="font-size:19px;font-weight:800;color:#1A140C;margin-bottom:10px;">다양한 기능이 기다리고 있어요</div>
        <p style="font-size:14px;color:#4A4436;line-height:1.75;margin:0 0 18px;">
          <b>${name}</b>님, ${when} 접속하지 않으셨어요.
          새로 열린 행사와 모집 공고는 물론, 뉴스레터와 유용한 정보까지 쌓였습니다.
          로그인하셔서 Festival Hub의 다양한 기능을 둘러보세요.
        </p>
        <a href="${NUDGE_APP_URL}/login" style="display:inline-block;background:${brand};color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">로그인해보기</a>
        <p style="font-size:12px;color:#9A9182;line-height:1.7;margin:18px 0 0;">
          알림이 불필요하시면 로그인 후 설정에서 조정하실 수 있습니다.
        </p>
      </div>
      <div style="padding:18px 28px;border-top:1px solid #F0E9DA;color:#9A9182;font-size:11px;line-height:1.6;">
        본 메일은 발신 전용입니다 · Festival Hub · <a href="${NUDGE_APP_URL}" style="color:#9A9182;">${NUDGE_APP_URL.replace('https://', '')}</a>
      </div>
    </div>
  </div>`,
  };
}
