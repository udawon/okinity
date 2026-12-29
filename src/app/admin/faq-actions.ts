'use server';

import { refresh, requireAdmin } from '@/lib/admin-guard';
import { answerAsk, askClaude, readerAsk, writeKnown, type Written } from '@/lib/ai-write';
import { FAQ_KEY, askGuide, parseFaq, putFaq } from '@/lib/faq';
import { readSiteFacts } from '@/lib/faq-facts';
import { readForEdit, setSiteContent } from '@/lib/site-content';
import { getTourCatalogEntry } from '@/lib/tour';
import { jstDateKey } from '@/lib/visit-key';

const MAX = 3000;
const known = (question: string) => question.trim().length > 0 && question.length <= 200;

/** 답을 저장한다. published 는 본인이 읽고 "올리기"를 눌렀을 때만 true. */
export async function saveAnswer(question: string, answer: string, published: boolean): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  if (!known(question)) return { error: '질문을 찾지 못했어요.' };
  if (published && !answer.trim()) return { error: '답을 적어 주세요.' };
  try {
    const items = parseFaq(await readForEdit(FAQ_KEY));
    const next = putFaq(items, { question, ask: askGuide(question).ask, answer: answer.trim().slice(0, MAX), published }, jstDateKey());
    await setSiteContent(FAQ_KEY, { items: next });
    refresh('/', 'layout');
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '저장하지 못했어요.' };
  }
}

/** AI 초안 — 사이트에 적힌 사실과 지금까지 적은 답만 재료로. 근거 없는 문장은 빠져서 돌아온다. */
export async function draftAnswer(question: string, memo: string): Promise<Partial<Written> & { error?: string }> {
  await requireAdmin();
  if (!known(question)) return { error: '질문을 찾지 못했어요.' };
  const guide = askGuide(question);
  const all = await readSiteFacts(guide);
  const facts = all.map((f) => f.text).join('\n');
  const draft = memo.slice(0, MAX);
  // 줄마다 어느 투어의 것인지 붙인다 — 다른 투어의 숫자를 가져다 쓴 문장을 가려내게
  const grounds = all.map((f) => (guide.tours.some((slug) => getTourCatalogEntry(slug)?.name === f.from) ? `[${f.from}] ${f.text}` : f.text)).join('\n');
  const out = await writeKnown(answerAsk(guide.ask, facts, draft), `오키니티\n${grounds}\n${draft}`);
  return out ?? { error: '지금은 AI가 쓰지 못했어요. 왼쪽에서 골라 직접 적어도 돼요.' };
}

/** 이 답만 읽은 AI에게 실제로 물어본다. */
export async function askReader(question: string, answer: string): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  if (!known(question) || !answer.trim()) return { error: '답을 먼저 적어 주세요.' };
  const text = await askClaude(readerAsk(question, answer.slice(0, MAX)));
  return text ? { text } : { error: '지금은 물어보지 못했어요.' };
}
