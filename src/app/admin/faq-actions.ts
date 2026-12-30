'use server';

import { refresh, requireAdmin } from '@/lib/admin-guard';
import { askClaude, readerAsk } from '@/lib/ai-write';
import { askMac } from '@/lib/ask-mac';
import { FAQ_KEY, askGuide, parseFaq, putFaq } from '@/lib/faq';
import { readSiteFacts } from '@/lib/faq-facts';
import { answerPrompt } from '@/lib/polish';
import { readForEdit, setSiteContent } from '@/lib/site-content';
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

/** 원님 맥의 Gemini가 쓴 답 — 재료는 사이트에 적힌 사실과 지금까지 적은 답뿐. 맥이 쉬면 빈손으로 돌아온다. */
export async function answerByMac(question: string, memo: string): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  if (!known(question)) return {};
  const guide = askGuide(question);
  const facts = (await readSiteFacts(guide)).map((f) => f.text).join('\n');
  const reply = await askMac(answerPrompt(guide.ask, facts, memo.slice(0, MAX)));
  return reply ? { text: reply } : {};
}

/** 이 답만 읽은 AI에게 실제로 물어본다. */
export async function askReader(question: string, answer: string): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  if (!known(question) || !answer.trim()) return { error: '답을 먼저 적어 주세요.' };
  const text = await askClaude(readerAsk(question, answer.slice(0, MAX)));
  return text ? { text } : { error: '지금은 물어보지 못했어요.' };
}
