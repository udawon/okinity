import { NextResponse } from 'next/server';
import { askAiReady } from '@/lib/ask-ai-server';
import type { AskItem } from '@/lib/ask-match';
import { FAQ_KEY, liveFaq, parseFaq, toursOf } from '@/lib/faq';
import { practiceMode } from '@/lib/practice-mode';
import { getSiteContent } from '@/lib/site-content';

export const dynamic = 'force-dynamic';

/** 고래상어가 읽는 답 — 어드민에서 올린 것만(/ko/faq 에 보이는 것과 같다). ai: 여기 없는 물음을 AI에게 읽힐 수 있는지. */
export async function GET() {
  const items: AskItem[] = liveFaq(parseFaq(await getSiteContent(FAQ_KEY))).map((i) => ({
    ask: i.ask,
    answer: i.answer,
    tours: toursOf(i)
  }));
  // 연습판은 브라우저마다 답이 다르다 — 나눠 쓰는 캐시에 두지 않는다
  const cache = practiceMode() ? 'no-store' : 'public, s-maxage=60, stale-while-revalidate=600';
  return NextResponse.json({ items, ai: askAiReady() }, { headers: { 'Cache-Control': cache } });
}
