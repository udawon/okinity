import { createVerify, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { accessToken, inspect, parseGoogleKey, searchHits } from './search-console';

const pair = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
const key = { client_email: 'reader@proj.iam.gserviceaccount.com', private_key: pair.privateKey };
const reply = (json: unknown, status = 200) => {
  const seen: { url: string; body: string }[] = [];
  return { seen, call: (async (url: string, init?: RequestInit) => (seen.push({ url: String(url), body: String(init?.body) }), new Response(JSON.stringify(json), { status }))) as unknown as typeof fetch };
};

describe('서치콘솔 읽기', () => {
  it('서비스 계정 열쇠만 받는다', () => {
    expect(parseGoogleKey(JSON.stringify(key))).toEqual(key);
    expect(parseGoogleKey('{"client_email":"me@gmail.com","private_key":"PRIVATE KEY"}')).toBeNull();
    expect(parseGoogleKey('아무 글')).toBeNull();
  });
  it('읽기 권한만 청하고, 열쇠로 서명한다', async () => {
    const r = reply({ access_token: 'a' });
    expect(await accessToken(key, 1_800_000_000_000, r.call)).toBe('a');
    const jwt = new URLSearchParams(r.seen[0].body).get('assertion')!;
    const [h, b, s] = jwt.split('.');
    expect(createVerify('RSA-SHA256').update(`${h}.${b}`).verify(pair.publicKey, s, 'base64url')).toBe(true);
    expect(JSON.parse(Buffer.from(b, 'base64url').toString()).scope).toBe('https://www.googleapis.com/auth/webmasters.readonly');
  });
  it('실적과 등록 여부를 읽는다', async () => {
    const r = reply({ rows: [{ keys: ['오키나와 스노클링'], clicks: 2, impressions: 40, ctr: 0.05, position: 11.2 }] });
    expect(await searchHits('t', '2026-12-01', '2026-12-28', ['query'], r.call)).toEqual([{ keys: ['오키나와 스노클링'], clicks: 2, impressions: 40, position: 11.2 }]);
    expect(r.seen[0].url).toContain('sc-domain%3Aokinity.com');
    const i = reply({ inspectionResult: { inspectionResultLink: 'https://search.google.com/x', indexStatusResult: { verdict: 'NEUTRAL', coverageState: '발견됨 - 현재 색인이 생성되지 않음' } } });
    expect(await inspect('t', 'https://okinity.com/ko', i.call)).toEqual({ listed: false, state: '발견됨 - 현재 색인이 생성되지 않음', link: 'https://search.google.com/x', crawledOn: '' });
  });
  it('권한이 없으면 무엇을 해야 하는지 말한다', async () => {
    await expect(searchHits('t', 'a', 'b', [], reply({}, 403).call)).rejects.toThrow('사용자 추가');
  });
});
