import 'server-only';
import { createHmac } from 'node:crypto';
import { addDays } from './admin-dashboard';
import { whoAmI, renewToken } from './instagram';
import { open, seal } from './mac-line';
import { okinawaTodayKey } from './okinawa-date';
import { practiceMode } from './practice-mode';
import { parseGoogleKey, type GoogleKey } from './search-console';
import { getSiteContent, readForEdit, setSiteContent } from './site-content';

/**
 * 바깥 계정의 열쇠 — 어드민에 붙여 넣으면 봉투에 봉해 site_content 'sns_account' 에 둔다.
 * 봉투를 여는 열쇠는 서버의 ADMIN_SESSION_SECRET 에서 만든다. 화면에는 계정 이름과 만료일만 나간다.
 */
export const ACCOUNT_KEY = 'sns_account';
type Saved = { letter: string; name: string; on: string; until?: string };
type Doc = { instagram?: Saved; google?: Saved };

function sealKey(): Buffer {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error('서버의 ADMIN_SESSION_SECRET이 없어 열쇠를 안전하게 둘 수 없어요.');
  return createHmac('sha256', secret).update('okinity-sns-account').digest();
}
const read = async (): Promise<Doc> => ((await getSiteContent(ACCOUNT_KEY)) ?? {}) as Doc;
const change = async (next: (d: Doc) => Doc) => setSiteContent(ACCOUNT_KEY, next(((await readForEdit(ACCOUNT_KEY)) ?? {}) as Doc) as Record<string, unknown>);

export type Link = { name: string; on: string; until?: string } | null;
/** 연결된 계정들 — 이름과 날짜만 */
export async function accountLinks(): Promise<{ instagram: Link; google: Link }> {
  const d = await read();
  const say = (s?: Saved): Link => (s ? { name: s.name, on: s.on, ...(s.until ? { until: s.until } : {}) } : null);
  return { instagram: say(d.instagram), google: say(d.google) };
}

export async function linkInstagram(token: string): Promise<string> {
  const me = await whoAmI(token);
  const on = okinawaTodayKey();
  await change((d) => ({ ...d, instagram: { letter: seal(sealKey(), { token, id: me.id }), name: me.username, on, until: addDays(on, 60) } }));
  return me.username;
}
export async function linkGoogle(raw: string): Promise<string> {
  const key = parseGoogleKey(raw);
  if (!key) throw new Error('구글 열쇠 파일의 내용이 아니에요. 내려받은 파일을 열어 전체를 복사해 주세요.');
  await change((d) => ({ ...d, google: { letter: seal(sealKey(), key), name: key.client_email, on: okinawaTodayKey() } }));
  return key.client_email;
}
export const unlink = (which: keyof Doc) => change((d) => ({ ...d, [which]: undefined }));

/** 인스타그램에 올릴 열쇠. 서른 날이 지났으면 새로 받아 둔다(예순 날이면 저절로 끝난다). */
export async function instagramKey(): Promise<{ token: string; id: string } | null> {
  const saved = (await read()).instagram;
  const key = saved && (open(sealKey(), saved.letter) as { token: string; id: string } | null);
  if (!key) return null;
  const today = okinawaTodayKey();
  if (practiceMode() || today < addDays(saved.on, 30)) return key;
  try {
    const token = await renewToken(key.token);
    await change((d) => ({ ...d, instagram: { ...saved, letter: seal(sealKey(), { token, id: key.id }), on: today, until: addDays(today, 60) } }));
    return { token, id: key.id };
  } catch {
    return key; // 아직 쓸 수 있으면 그대로 쓴다. 끝났으면 올릴 때 이유가 나온다
  }
}
export async function googleKey(): Promise<GoogleKey | null> {
  const saved = (await read()).google;
  return saved ? (open(sealKey(), saved.letter) as GoogleKey | null) : null;
}
