import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

/**
 * 사이트 ↔ 원님 맥 — 글 다듬기를 맡기고 받는 줄(사이트와 맥이 함께 쓰는 순수 코드).
 * 둘 다 Supabase Realtime의 한 자리에 먼저 연결해 두고 봉한 글만 주고받는다.
 * 맥에 바깥에서 들어오는 문을 열지 않고, 저장소에는 아무것도 남지 않는다.
 * 자리 이름과 열쇠는 양쪽이 이미 가진 값에서 만들어 새 비밀번호가 필요 없다.
 */
export type Job = { id: string; at: number; prompt: string };
/** got: 맥이 받았다 / text: 다듬은 글 / fail: 못 했다 */
export type Reply = { id: string; got?: true; text?: string; fail?: string };

export const JOB_EVENT = 'job';
export const REPLY_EVENT = 'reply';
/** 이보다 오래된 부탁은 하지 않는다 */
export const JOB_LIFE = 60_000;
const MAX_CHARS = 20_000;

export function lineOf(secret: string): { topic: string; key: Buffer } {
  const make = (use: string) => createHmac('sha256', secret).update(`okinity-mac-line:${use}`).digest();
  return { topic: `line-${make('topic').toString('hex').slice(0, 40)}`, key: make('key') };
}

export function seal(key: Buffer, data: unknown): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

/** 열쇠가 다르거나 손댄 봉투면 null */
export function open(key: Buffer, letter: unknown): unknown {
  if (typeof letter !== 'string') return null;
  try {
    const raw = Buffer.from(letter, 'base64url');
    const d = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
  } catch {
    return null;
  }
}

/** 부탁을 받을지 — 같은 것, 오래된 것, 너무 긴 것, 너무 잦은 것을 거른다. */
export function createDesk({ perMinute = 10, perDay = 150 } = {}) {
  const seen = new Map<string, number>();
  let taken: number[] = [];
  return {
    take(job: unknown, now: number): 'ok' | 'again' | 'full' | 'no' {
      const j = job as Partial<Job> | null;
      if (typeof j?.id !== 'string' || typeof j.at !== 'number' || typeof j.prompt !== 'string') return 'no';
      if (seen.has(j.id)) return 'again';
      if (Math.abs(now - j.at) > JOB_LIFE || !j.prompt.trim() || j.prompt.length > MAX_CHARS) return 'no';
      for (const [id, at] of seen) if (now - at > JOB_LIFE * 2) seen.delete(id);
      seen.set(j.id, now);
      taken = taken.filter((t) => now - t < 86_400_000);
      if (taken.length >= perDay || taken.filter((t) => now - t < 60_000).length >= perMinute) return 'full';
      taken.push(now);
      return 'ok';
    }
  };
}

/** Gemini 도구(agy)의 JSON 답에서 글만 */
export function readAgy(out: string): string | null {
  try {
    const d = JSON.parse(out.slice(out.indexOf('{'))) as { status?: string; response?: string };
    return (d.status === 'SUCCESS' && d.response?.trim()) || null;
  } catch {
    return null;
  }
}
