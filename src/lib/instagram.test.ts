import { describe, expect, it } from 'vitest';
import { publish, renewToken, whoAmI } from './instagram';

type Hit = { url: string; body: string };
function fake(answers: (hit: Hit, n: number) => { status?: number; json: unknown }) {
  const hits: Hit[] = [];
  const call = (async (url: string, init?: RequestInit) => {
    const hit = { url: String(url), body: String(init?.body ?? '') };
    hits.push(hit);
    const a = answers(hit, hits.length);
    return new Response(JSON.stringify(a.json), { status: a.status ?? 200 });
  }) as unknown as typeof fetch;
  return { call, hits };
}
const input = { token: 't', id: '17', images: ['https://x/1.jpg', 'https://x/2.jpg'], caption: '글', alt: '푸른동굴' };
const calm = async () => {};

describe('인스타그램에 올리기', () => {
  it('사진마다 판을 만들고, 차례대로 묶어서, 다 읽힌 뒤에 올린다', async () => {
    let checks = 0;
    const { call, hits } = fake(({ url, body }) => {
      if (url.includes('fields=status_code')) return { json: { status_code: ++checks < 3 ? 'IN_PROGRESS' : 'FINISHED' } };
      if (url.includes('fields=permalink')) return { json: { permalink: 'https://www.instagram.com/p/abc/' } };
      if (url.endsWith('/media_publish')) return { json: { id: 'done' } };
      return { json: { id: body.includes('CAROUSEL') ? 'box' : body.includes('1.jpg') ? 'a' : 'b' } };
    });
    expect(await publish(input, call, calm)).toEqual({ id: 'done', url: 'https://www.instagram.com/p/abc/' });
    const box = hits.find((h) => h.body.includes('CAROUSEL'))!;
    expect(new URLSearchParams(box.body).get('children')).toBe('a,b');
    const last = hits.findIndex((h) => h.url.endsWith('/media_publish'));
    expect(hits.slice(0, last).some((h) => h.url.includes('/box?fields=status_code'))).toBe(true);
    expect(hits.filter((h) => h.url.endsWith('/media_publish'))).toHaveLength(1);
  });
  it('사진을 못 읽으면 올리지 않고 이유를 말한다', async () => {
    const { call, hits } = fake(({ url }) => (url.includes('status_code') ? { json: { status_code: 'ERROR' } } : { json: { id: 'a' } }));
    await expect(publish(input, call, calm)).rejects.toThrow('사진을 읽지 못했어요');
    expect(hits.some((h) => h.url.endsWith('/media_publish'))).toBe(false);
  });
  it('이미 올라갔으면 주소를 못 받아도 성공이다', async () => {
    const { call } = fake(({ url }) =>
      url.includes('permalink') ? { status: 500, json: {} } : url.includes('status_code') ? { json: { status_code: 'FINISHED' } } : { json: { id: 'x' } }
    );
    expect(await publish(input, call, calm)).toEqual({ id: 'x', url: '' });
  });
  it('열쇠가 끝났으면 다시 연결하라고 말한다', async () => {
    const { call } = fake(() => ({ status: 400, json: { error: { code: 190, message: 'expired' } } }));
    await expect(whoAmI('t', call)).rejects.toThrow('다시 넣어');
  });
  it('계정 번호와 새 열쇠를 읽는다', async () => {
    expect(await whoAmI('t', fake(() => ({ json: { user_id: 17, username: 'okinity' } })).call)).toEqual({ id: '17', username: 'okinity' });
    expect(await renewToken('t', fake(() => ({ json: { access_token: 'n' } })).call)).toBe('n');
  });
});
