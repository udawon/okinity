import { createSign } from 'node:crypto';

/**
 * 구글 서치콘솔 읽기 — 검색에 몇 번 나왔고 몇 번 눌렸는지, 화면마다 구글에 등록됐는지.
 * 서비스 계정 열쇠로 읽기 권한만 쓴다. 서버에서만 부른다. call 은 시험에서 바꿔 끼운다.
 */
export const PROPERTY = 'sc-domain:okinity.com';
export type GoogleKey = { client_email: string; private_key: string };
type Call = typeof fetch;

export function parseGoogleKey(raw: string): GoogleKey | null {
  try {
    const d = JSON.parse(raw) as Partial<GoogleKey>;
    return typeof d.client_email === 'string' && /@.+\.iam\.gserviceaccount\.com$/.test(d.client_email) && typeof d.private_key === 'string' && d.private_key.includes('PRIVATE KEY')
      ? { client_email: d.client_email, private_key: d.private_key }
      : null;
  } catch {
    return null;
  }
}

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
export async function accessToken(key: GoogleKey, now = Date.now(), call: Call = fetch): Promise<string> {
  const iat = Math.floor(now / 1000);
  const head = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 })}`;
  const sign = createSign('RSA-SHA256').update(head).sign(key.private_key, 'base64url');
  const res = await call('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${sign}` }).toString(),
    cache: 'no-store'
  });
  const d = (await res.json().catch(() => ({}))) as { access_token?: string };
  if (!res.ok || !d.access_token) throw new Error('구글이 열쇠를 받아 주지 않았어요. 열쇠를 지우고 새로 만들었다면 다시 넣어 주세요.');
  return d.access_token;
}

export type Hit = { keys: string[]; clicks: number; impressions: number; position: number };
async function post<T>(url: string, token: string, body: unknown, call: Call): Promise<T> {
  const res = await call(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
  if (res.status === 403) throw new Error('서치콘솔에서 이 계정에 보기 권한을 주지 않았어요. 사용자 추가에서 이메일을 넣어 주세요.');
  if (!res.ok) throw new Error(`서치콘솔이 대답하지 않아요(${res.status}). 잠시 뒤 다시 열어 주세요.`);
  return (await res.json()) as T;
}
/** 기간(포함)의 검색 실적. dims 는 page·query·date 가운데서 */
export async function searchHits(token: string, from: string, to: string, dims: string[], call: Call = fetch): Promise<Hit[]> {
  const d = await post<{ rows?: Hit[] }>(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(PROPERTY)}/searchAnalytics/query`,
    token, { startDate: from, endDate: to, dimensions: dims, rowLimit: 1000 }, call
  );
  return (d.rows ?? []).map(({ keys, clicks, impressions, position }) => ({ keys: keys ?? [], clicks, impressions, position }));
}
export type Listed = { listed: boolean; state: string; link: string; crawledOn: string };
/** 이 화면이 구글에 등록돼 있는지 */
export async function inspect(token: string, url: string, call: Call = fetch): Promise<Listed> {
  const d = await post<{ inspectionResult?: { inspectionResultLink?: string; indexStatusResult?: { verdict?: string; coverageState?: string; lastCrawlTime?: string } } }>(
    'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', token, { inspectionUrl: url, siteUrl: PROPERTY, languageCode: 'ko' }, call
  );
  const r = d.inspectionResult;
  return {
    listed: r?.indexStatusResult?.verdict === 'PASS',
    state: r?.indexStatusResult?.coverageState ?? '',
    link: r?.inspectionResultLink ?? '',
    crawledOn: r?.indexStatusResult?.lastCrawlTime?.slice(0, 10) ?? ''
  };
}
