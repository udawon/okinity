import { afterEach, describe, expect, it, vi } from 'vitest';
import { isPractice, practiceBlocks } from './practice-mode';
import { createSession, verifySession } from './admin-auth';

describe('연습판 켜짐 — 본 사이트에서는 절대 켜지지 않는다', () => {
  it('시안(preview)과 로컬 스위치에서만 켜진다', () => {
    expect(isPractice({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(isPractice({ ADMIN_PRACTICE: '1' })).toBe(true);
    expect(isPractice({})).toBe(false);
  });
  it('본 사이트는 스위치가 잘못 켜져 있어도 연습판이 아니다', () => {
    expect(isPractice({ VERCEL_ENV: 'production', ADMIN_PRACTICE: '1' })).toBe(false);
  });
});

describe('연습판 자물쇠 — 실제 저장소에 쓰지 못한다', () => {
  const db = 'https://x.supabase.co/rest/v1';
  it('읽기가 아닌 요청은 모두 막는다', () => {
    for (const m of ['POST', 'PATCH', 'PUT', 'DELETE', 'post']) expect(practiceBlocks(m, `${db}/site_content`)).toBe(true);
    expect(practiceBlocks('POST', 'https://x.supabase.co/storage/v1/object/upload/sign/media/a.webp')).toBe(true);
  });
  it('글은 읽되 예약(손님 정보)은 읽지도 못한다', () => {
    expect(practiceBlocks('GET', `${db}/site_content?select=key`)).toBe(false);
    expect(practiceBlocks(undefined, `${db}/geo_checks`)).toBe(false);
    expect(practiceBlocks('GET', `${db}/inquiries?select=*`)).toBe(true);
    expect(practiceBlocks('HEAD', `${db}/inquiries`)).toBe(true);
  });
});

describe('연습판 로그인은 본 사이트에서 통하지 않는다', () => {
  afterEach(() => vi.unstubAllEnvs());
  const live = () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ADMIN_SESSION_SECRET', 'x'.repeat(48));
  };
  it('연습판 표 → 본 사이트 거절, 본 사이트 표 → 연습판 거절', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    const practice = await createSession();
    expect(await verifySession(practice)).toBe(true);
    live();
    expect(await verifySession(practice)).toBe(false);
    const real = await createSession();
    expect(await verifySession(real)).toBe(true);
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(await verifySession(real)).toBe(false);
  });
});
