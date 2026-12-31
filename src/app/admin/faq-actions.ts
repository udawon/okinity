'use server';

import { refresh, requireAdmin } from '@/lib/admin-guard';
import { askClaude, readerAsk } from '@/lib/ai-write';
import { askMac } from '@/lib/ask-mac';
import { FAQ_KEY, askGuide, dropFaq, parseFaq, putFaq } from '@/lib/faq';
import { readGround } from '@/lib/faq-facts';
import { answerPrompt } from '@/lib/polish';
import { readForEdit, setSiteContent } from '@/lib/site-content';
import { TOUR_CATALOG } from '@/lib/tour';
import { jstDateKey } from '@/lib/visit-key';

const MAX = 3000;
const ASK_MAX = 120;
/** 손님에게 보이는 물음은 120자까지다(FaqItemSchema) — 넘으면 저장해도 다시 읽히지 않는다 */
const known = (question: string) => question.trim().length > 0 && question.length <= 200 && askGuide(question).ask.length <= ASK_MAX;
const realTours = (tours: string[]) => TOUR_CATALOG.map((t) => t.slug).filter((slug) => tours.includes(slug));

/** 답을 저장한다. published 는 본인이 읽고 "올리기"를 눌렀을 때만 true. tours: 이 물음을 놓을 투어(고른 때만). */
export async function saveAnswer(question: string, answer: string, published: boolean, tours?: string[]): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  if (!known(question)) return { error: `질문은 ${ASK_MAX}자까지 적을 수 있어요.` };
  if (published && !answer.trim()) return { error: '답을 적어 주세요.' };
  try {
    const items = parseFaq(await readForEdit(FAQ_KEY));
    const guide = askGuide(question);
    // 정해 둔 투어 그대로면 적지 않는다 — 나중에 정해 둔 투어가 바뀌면 따라가게
    const chosen = tours ? realTours(tours) : items.find((i) => i.question === question)?.tours;
    const own = chosen && chosen.join() !== realTours(guide.tours).join() ? { tours: chosen } : {};
    const next = putFaq(items, { question, ask: guide.ask, answer: answer.trim().slice(0, MAX), published, ...own }, jstDateKey());
    await setSiteContent(FAQ_KEY, { items: next });
    refresh('/', 'layout');
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '저장하지 못했어요.' };
  }
}

/** 직접 적은 질문을 지운다. 손님에게 보이는 동안에는 지우지 않는다 — 먼저 내린다. */
export async function dropAnswer(question: string): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  try {
    const items = parseFaq(await readForEdit(FAQ_KEY));
    if (items.find((i) => i.question === question)?.published) return { error: '손님에게 보이는 질문이에요. 먼저 내려 주세요.' };
    await setSiteContent(FAQ_KEY, { items: dropFaq(items, question) });
    refresh('/', 'layout');
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '지우지 못했어요.' };
  }
}

/** 원님 맥의 Gemini가 쓴 답 — 재료는 사이트에 적힌 사실과 지금까지 적은 답뿐. 맥이 쉬면 빈손으로 돌아온다. */
export async function answerByMac(question: string, memo: string, tours?: string[]): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  if (!known(question)) return {};
  const { guide, facts } = await readGround(question, tours && realTours(tours));
  const reply = await askMac(answerPrompt(guide.ask, facts.map((f) => f.text).join('\n'), memo.slice(0, MAX)));
  return reply ? { text: reply } : {};
}

/** 이 답만 읽은 AI에게 실제로 물어본다. */
export async function askReader(question: string, answer: string): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  if (!known(question) || !answer.trim()) return { error: '답을 먼저 적어 주세요.' };
  const text = await askClaude(readerAsk(question, answer.slice(0, MAX)));
  return text ? { text } : { error: '지금은 물어보지 못했어요.' };
}
