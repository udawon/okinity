'use server';

import { revalidateTag } from 'next/cache';
import { refresh, requireAdmin } from '@/lib/admin-guard';
import { instagramKey, linkGoogle, linkInstagram, unlink } from '@/lib/accounts';
import { askMac } from '@/lib/ask-mac';
import { parseBlogItems } from '@/lib/blog';
import { CARDS_KEY, CardSchema, MARKS_KEY, PLACES, parseCards, parseMarks, putCard, type Card, type Place } from '@/lib/cards';
import { EVENTS_KEY, SeaEventSchema, eventProblem, parseEvents, putEvent, type SeaEvent } from '@/lib/events';
import { EXPOSURE_KEY, parseDone, type Done } from '@/lib/exposure';
import { publish } from '@/lib/instagram';
import { okinawaTodayKey } from '@/lib/okinawa-date';
import { polishPrompt } from '@/lib/polish';
import { practiceMode } from '@/lib/practice-mode';
import { CONTENT_KEYS, readForEdit, setSiteContent } from '@/lib/site-content';

export type Result = { ok?: true; error?: string };
const why = (e: unknown) => (e instanceof Error ? e.message : '저장하지 못했어요.');
async function run<T extends Result>(work: () => Promise<T>): Promise<T | Result> {
  await requireAdmin();
  try {
    return await work();
  } catch (e) {
    return { error: why(e) };
  }
}

// ── 카드 ──────────────────────────────────────────────────────────────

async function writeCard(change: (items: Card[]) => Card): Promise<Card> {
  const items = parseCards(await readForEdit(CARDS_KEY));
  const next = change(items);
  await setSiteContent(CARDS_KEY, { items: putCard(items, next) });
  refresh('/', 'layout');
  return next;
}
const clean = (raw: Card): Card => {
  const c = CardSchema.safeParse(raw);
  if (!c.success) throw new Error('카드에 적은 글이 너무 길거나 비어 있어요.');
  return c.data;
};

/** 고친 초안을 둔다. 이미 올린 카드의 상태는 건드리지 않는다. */
export async function saveCard(raw: Card): Promise<Result> {
  return run(async () => {
    const card = clean(raw);
    await writeCard((items) => {
      const old = items.find((c) => c.code === card.code);
      return { ...card, state: old?.state ?? 'draft', on: old?.on ?? '', sent: old?.sent ?? {}, cover: old?.cover ?? '' };
    });
    return { ok: true };
  });
}
export async function skipCard(raw: Card): Promise<Result> {
  return run(async () => {
    await writeCard(() => ({ ...clean(raw), state: 'skip', on: okinawaTodayKey() }));
    return { ok: true };
  });
}

export type Approved = Result & { card?: Card; instagram?: 'sent' | 'practice' | 'off' | 'failed'; note?: string };
/**
 * 승인. 인스타그램이 연결돼 있으면 바로 올린다.
 * 실제로 올리는 것은 본 사이트에서만 — 시안에서는 올린 셈만 친다.
 */
export async function approveCard(raw: Card, images: string[]): Promise<Approved> {
  return run(async (): Promise<Approved> => {
    // 우리 저장소에 방금 올린 그림만
    const ours = practiceMode() ? '/practice-media/' : `${process.env.SUPABASE_URL}/storage/v1/object/public/`;
    if (!images.length || !images.every((u) => u.startsWith(ours))) throw new Error('카드 그림이 올라가지 않았어요. 다시 눌러 주세요.');
    const today = okinawaTodayKey();
    const card = await writeCard((items) => {
      const old = items.find((c) => c.code === raw.code);
      return { ...clean(raw), state: 'approved', on: old?.on || today, sent: old?.sent ?? {}, cover: images[0] ?? '' };
    });
    if (card.sent.instagram) return { ok: true, card, instagram: 'sent' };
    const put = (sent: NonNullable<Card['sent']['instagram']>) => writeCard((items) => ({ ...(items.find((c) => c.code === card.code) ?? card), sent: { ...card.sent, instagram: sent } }));
    if (process.env.VERCEL_ENV !== 'production') return { ok: true, card: await put({ on: today, url: '', id: 'practice' }), instagram: 'practice' };
    const key = await instagramKey();
    if (!key) return { ok: true, card, instagram: 'off' };
    try {
      const post = await publish({ ...key, images, caption: card.caption, alt: `${card.title} ${card.sub}`.trim() });
      return { ok: true, card: await put({ on: today, url: post.url, id: post.id }), instagram: 'sent' };
    } catch (e) {
      return { ok: true, card, instagram: 'failed', note: why(e) };
    }
  }) as Promise<Approved>;
}

/** 손으로 올린 곳에 표시한다. on 이 false 면 지운다. */
export async function markSent(code: string, place: Place, on: boolean): Promise<Result & { card?: Card }> {
  return run(async () => {
    if (!PLACES.includes(place)) throw new Error('모르는 곳이에요.');
    const card = await writeCard((items) => {
      const old = items.find((c) => c.code === code);
      if (!old) throw new Error('카드를 찾지 못했어요. 화면을 새로 열어 주세요.');
      const sent = { ...old.sent };
      if (on) sent[place] = { on: okinawaTodayKey(), url: '', id: '' };
      else delete sent[place];
      return { ...old, sent };
    });
    return { ok: true as const, card };
  });
}

/** 이 기록의 사진을 SNS에 써도 된다고 손님이 하셨는지 */
export async function permitPost(postId: string, ok: boolean): Promise<Result> {
  return run(async () => {
    const items = parseBlogItems((await readForEdit(CONTENT_KEYS.blog))?.items);
    if (!items.some((p) => p.id === postId)) throw new Error('기록을 찾지 못했어요.');
    await setSiteContent(CONTENT_KEYS.blog, { items: items.map((p) => (p.id === postId ? { ...p, snsOk: ok } : p)) });
    refresh('/', 'layout');
    return { ok: true };
  });
}
/** 얼굴이 안 보이는 사진들 */
export async function markPlain(urls: string[], on: boolean): Promise<Result> {
  return run(async () => {
    const old = parseMarks(await readForEdit(MARKS_KEY));
    const plain = on ? [...new Set([...old, ...urls.filter((u) => u.length < 500).slice(0, 60)])] : old.filter((u) => !urls.includes(u));
    await setSiteContent(MARKS_KEY, { plain });
    refresh('/', 'layout');
    return { ok: true };
  });
}

/** 원님 맥의 Gemini가 다듬은 글. 사실 검사는 가져온 글과 똑같이 화면에서 지난다. */
export async function polishCaption(source: string, text: string): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  if (!text.trim()) return {};
  const reply = await askMac(polishPrompt(source.slice(0, 6000), text.slice(0, 2200)));
  return reply ? { text: reply } : {};
}

// ── 행사 ──────────────────────────────────────────────────────────────

export async function saveEvent(raw: SeaEvent): Promise<Result> {
  return run(async () => {
    const e = SeaEventSchema.safeParse(raw);
    if (!e.success) throw new Error('이름과 혜택, 기간을 적어 주세요.');
    const problem = e.data.published ? eventProblem(e.data, okinawaTodayKey()) : null;
    if (problem) throw new Error(problem);
    await setSiteContent(EVENTS_KEY, { items: putEvent(parseEvents(await readForEdit(EVENTS_KEY)), e.data) });
    refresh('/', 'layout');
    return { ok: true };
  });
}
export async function dropEvent(id: string): Promise<Result> {
  return run(async () => {
    const items = parseEvents(await readForEdit(EVENTS_KEY));
    await setSiteContent(EVENTS_KEY, { items: items.filter((e) => e.id !== id) });
    refresh('/', 'layout');
    return { ok: true };
  });
}

// ── 노출 ──────────────────────────────────────────────────────────────

/** "했어요" — 그때의 숫자와 함께 적어 두고 뒤에 견준다. */
export async function logExposure(done: Omit<Done, 'on'>): Promise<Result> {
  return run(async () => {
    const items = parseDone(await readForEdit(EXPOSURE_KEY));
    const [next] = parseDone({ items: [{ ...done, on: okinawaTodayKey() }] });
    if (!next) throw new Error('적지 못했어요. 화면을 새로 열어 주세요.');
    await setSiteContent(EXPOSURE_KEY, { items: [next, ...items.filter((d) => d.id !== next.id)].slice(0, 200) });
    refresh('/', 'layout');
    return { ok: true };
  });
}

// ── 연결 ──────────────────────────────────────────────────────────────

export async function link(which: 'instagram' | 'google', secret: string): Promise<Result & { name?: string }> {
  return run(async () => {
    if (practiceMode()) throw new Error('시안에서는 연결하지 않아요. 본 사이트에 올린 뒤 그곳의 어드민에서 넣어 주세요.');
    const value = secret.trim();
    if (!value) throw new Error('열쇠를 붙여 넣어 주세요.');
    const name = which === 'instagram' ? await linkInstagram(value) : await linkGoogle(value);
    revalidateTag('search-data');
    refresh('/admin', 'layout');
    return { ok: true as const, name };
  });
}
export async function cut(which: 'instagram' | 'google'): Promise<Result> {
  return run(async () => {
    await unlink(which);
    revalidateTag('search-data');
    refresh('/admin', 'layout');
    return { ok: true };
  });
}
