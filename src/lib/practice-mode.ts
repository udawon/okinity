/**
 * 연습판 — 시안(Vercel Preview)의 어드민은 실제 저장소를 읽기만 하고, 저장은 이 브라우저의 연습 기록에만 남긴다.
 * 본 사이트(production)에서는 어떤 설정이 있어도 켜지지 않는다. 엣지 미들웨어에서도 쓰므로 의존 없는 순수 모듈.
 */
type Env = Record<string, string | undefined>;

export function isPractice(env: Env): boolean {
  if (env.VERCEL_ENV === 'production') return false;
  return env.VERCEL_ENV === 'preview' || env.ADMIN_PRACTICE === '1';
}

/** 지금 이 서버가 연습판인지 — 미들웨어(엣지)에서 값이 심기도록 이름을 그대로 적는다. */
export function practiceMode(): boolean {
  return isPractice({ VERCEL_ENV: process.env.VERCEL_ENV, ADMIN_PRACTICE: process.env.ADMIN_PRACTICE });
}

/** 연습 기록을 가리키는 쿠키 — "이용자.판번호" */
export const PRACTICE_COOKIE = 'okinity_practice';

/**
 * 연습판에서 저장소로 나가는 요청 가운데 막을 것 — 읽기(GET·HEAD)가 아니면 모두, 예약(손님 정보)은 읽기도.
 * 코드가 실수로 저장을 불러도 실제 글·예약에 닿지 않게 하는 마지막 자물쇠.
 */
export function practiceBlocks(method: string | undefined, url: string): boolean {
  const m = (method ?? 'GET').toUpperCase();
  if (m !== 'GET' && m !== 'HEAD') return true;
  return /\/rest\/v1\/inquiries(\?|$|\/)/.test(url);
}
