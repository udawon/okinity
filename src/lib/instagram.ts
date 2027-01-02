/**
 * 인스타그램에 여러 장 올리기 — Instagram API with Instagram Login(공식 문서 기준, 2027-01-02 확인).
 * 차례: 사진마다 판 만들기 → 한 벌로 묶기 → 다 읽혔는지 확인 → 올리기 → 주소 받기.
 * 서버에서만 부른다. call 은 시험에서 바꿔 끼운다.
 */
const HOST = 'https://graph.instagram.com';
const V = 'v27.0';
type Call = typeof fetch;
type Answer = { error?: { message?: string; code?: number; error_user_msg?: string } } & Record<string, unknown>;

async function ask(call: Call, url: string, body?: Record<string, string>): Promise<Answer> {
  const res = await call(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString(), cache: 'no-store' } : { cache: 'no-store' });
  const data = (await res.json().catch(() => ({}))) as Answer;
  if (!res.ok || data.error) throw new Error(say(data.error, res.status));
  return data;
}
/** 오류를 사람 말로 */
function say(e: Answer['error'], status: number): string {
  if (e?.code === 190) return '인스타그램 연결이 끝났어요. 연결 화면에서 열쇠를 다시 넣어 주세요.';
  if (e?.code === 9 || e?.code === 4) return '인스타그램이 오늘 올릴 수 있는 수를 다 썼다고 해요. 내일 다시 눌러 주세요.';
  return `인스타그램이 받지 않았어요: ${e?.error_user_msg ?? e?.message ?? `응답 ${status}`}`;
}

export async function whoAmI(token: string, call: Call = fetch): Promise<{ id: string; username: string }> {
  const d = await ask(call, `${HOST}/${V}/me?fields=user_id,username&access_token=${encodeURIComponent(token)}`);
  const id = String(d.user_id ?? d.id ?? '');
  if (!id || typeof d.username !== 'string') throw new Error('인스타그램 계정을 확인하지 못했어요.');
  return { id, username: d.username };
}
export async function renewToken(token: string, call: Call = fetch): Promise<string> {
  const d = await ask(call, `${HOST}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  if (typeof d.access_token !== 'string') throw new Error('새 열쇠를 받지 못했어요.');
  return d.access_token;
}

const MAX_SHOTS = 10;
export async function publish(
  input: { token: string; id: string; images: string[]; caption: string; alt: string },
  call: Call = fetch,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))
): Promise<{ id: string; url: string }> {
  const { token, id, caption, alt } = input;
  const images = input.images.slice(0, MAX_SHOTS);
  if (images.length < 2) throw new Error('카드가 두 장은 있어야 해요.');
  const at = `${HOST}/${V}`;
  const access_token = token;
  const ready = async (box: string) => {
    for (let i = 0; i < 20; i++) {
      const s = (await ask(call, `${at}/${box}?fields=status_code&access_token=${encodeURIComponent(token)}`)).status_code;
      if (s === 'FINISHED' || s === 'PUBLISHED') return;
      if (s === 'ERROR' || s === 'EXPIRED') throw new Error('인스타그램이 사진을 읽지 못했어요. 잠시 뒤 다시 눌러 주세요.');
      await wait(2500);
    }
    throw new Error('인스타그램이 사진을 읽는 데 오래 걸려요. 아직 올라가지 않았으니 잠시 뒤 다시 눌러 주세요.');
  };
  const made = await Promise.all(images.map((image_url, i) => ask(call, `${at}/${id}/media`, { image_url, is_carousel_item: 'true', alt_text: `${alt} ${i + 1}`.slice(0, 1000), access_token })));
  const children = made.map((m) => String(m.id));
  await Promise.all(children.map(ready));
  const box = String((await ask(call, `${at}/${id}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: caption.slice(0, 2200), access_token })).id);
  await ready(box);
  const done = String((await ask(call, `${at}/${id}/media_publish`, { creation_id: box, access_token })).id);
  // 이미 올라갔다 — 주소를 못 받아도 실패로 치지 않는다
  const link = await ask(call, `${at}/${done}?fields=permalink&access_token=${encodeURIComponent(token)}`).catch(() => ({}) as Answer);
  return { id: done, url: typeof link.permalink === 'string' ? link.permalink : '' };
}
