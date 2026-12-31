import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const recordVisit = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@/lib/visits', () => ({ recordVisit }));

import { POST } from './route';

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
const visit = (body?: string) =>
  POST(
    new NextRequest('https://okinity.com/api/visit', {
      method: 'POST',
      headers: { 'user-agent': CHROME, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body })
    })
  );

describe('/api/visit — 손님 방문만 센다', () => {
  beforeEach(() => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('ADMIN_SESSION_SECRET', 'x'.repeat(40));
    recordVisit.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('사이트가 보낸 방문(유입처 있음)은 기록한다', async () => {
    expect((await visit(JSON.stringify({ source: 'chatgpt' }))).status).toBe(204);
    expect(recordVisit).toHaveBeenCalledWith(expect.any(String), expect.any(String), 'chatgpt');
  });

  it.each([
    ['본문 없음', undefined],
    ['유입처 없음', '{}'],
    ['모르는 값', JSON.stringify({ source: '<script>' })],
    ['깨진 본문', '{']
  ])('유입처 없이 온 요청은 자동 프로그램이라 세지 않는다 — %s', async (_, body) => {
    expect((await visit(body)).status).toBe(204);
    expect(recordVisit).not.toHaveBeenCalled();
  });
});
