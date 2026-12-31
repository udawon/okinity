import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, verifySession } from '@/lib/admin-auth';
import { clientIp, isBot, jstDateKey, visitorHash } from '@/lib/visit-key';
import { recordVisit } from '@/lib/visits';
import { normalizeSourceId } from '@/lib/traffic-source';

/**
 * 방문 기록(공개 페이지 비콘) — 항상 204(결과를 알려주지 않음).
 * 제외: 운영 배포가 아닌 환경(로컬·프리뷰가 운영 DB 를 오염시키지 않게), 봇, 어드민 본인, 다른 사이트에서 온 요청,
 * 유입처 없이 온 요청(사이트는 늘 함께 보낸다 — 브라우저인 척하는 자동 프로그램).
 */
export async function POST(req: NextRequest) {
  const skip = new NextResponse(null, { status: 204 });
  if (process.env.VERCEL_ENV !== 'production') return skip;

  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) return skip;

  const ua = req.headers.get('user-agent') ?? '';
  if (isBot(ua)) return skip;

  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.nextUrl.host) return skip;

  if (await verifySession(req.cookies.get(ADMIN_COOKIE)?.value)) return skip;

  // 유입처(사이트 이름만) — 없거나 모르는 값이면 우리 페이지가 보낸 것이 아니다
  const body = (await req.json().catch(() => null)) as { source?: unknown } | null;
  const source = normalizeSourceId(body?.source);
  if (!source) return skip;

  try {
    const day = jstDateKey();
    await recordVisit(day, await visitorHash(secret, day, clientIp(req.headers), ua), source);
  } catch {
    // 집계 실패는 방문자 경험과 무관 — 조용히 무시
  }
  return skip;
}
