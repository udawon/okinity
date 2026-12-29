'use server';

import { refresh, requireAdmin } from '@/lib/admin-guard';
import { readForEdit, setSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { parseBlogItems } from '@/lib/blog';
import { polishAsk, writeKnown } from '@/lib/ai-write';
import { keepOwn } from '@/lib/fact-guard';
import { TourLogSchema, logPost, logSource, type TourLog } from '@/lib/tour-log';

export type LogState = { ok?: boolean; error?: string };

/**
 * 폰에서 남긴 기록을 블로그 글로 저장한다. published 는 본인이 읽고 "올리기"를 눌렀을 때만 true.
 * id 는 화면이 정한다 — 바다 위 인터넷이 끊겨 다시 눌러도 같은 글이 두 번 생기지 않게.
 */
export async function saveLog(id: string, input: TourLog, title: string, text: string, published: boolean): Promise<LogState> {
  await requireAdmin();
  const log = TourLogSchema.safeParse(input);
  if (!log.success || !/^b-[a-z0-9]+-[a-z0-9]+$/.test(id)) return { error: '적은 내용을 읽지 못했어요. 화면을 새로 열어 주세요.' };
  if (!title.trim()) return { error: '제목을 적어 주세요.' };
  try {
    const post = logPost(id, log.data, title.slice(0, 120), text.slice(0, 6000), published);
    const items = parseBlogItems((await readForEdit(CONTENT_KEYS.blog))?.items);
    const at = items.findIndex((p) => p.id === id);
    if (at >= 0) items[at] = post;
    else items.unshift(post);
    await setSiteContent(CONTENT_KEYS.blog, { items });
    refresh('/', 'layout');
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '저장하지 못했어요.' };
  }
}

export type PolishState = { text?: string; removed?: string[]; error?: string };

/** AI가 문장을 다듬는다. 고른 것·적은 말·지금 글에 없는 사실이 끼면 그 문장은 빠져서 돌아온다. */
export async function polishLog(input: TourLog, text: string): Promise<PolishState> {
  await requireAdmin();
  const log = TourLogSchema.safeParse(input);
  if (!log.success) return { error: '적은 내용을 읽지 못했어요.' };
  const draft = text.slice(0, 6000);
  // 본인이 고쳐 적은 글도 본인이 아는 사실이다
  const source = `${logSource(log.data)}\n${log.data.words}\n${draft}`;
  const out = await writeKnown(polishAsk(source, draft), source);
  return out ? { ...out, text: keepOwn(out.text, log.data.words) } : { error: '지금은 다듬지 못했어요. 이대로 올려도 괜찮아요.' };
}
