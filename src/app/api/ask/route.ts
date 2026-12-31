import { NextResponse } from 'next/server';
import { z } from 'zod';
import { askAi, askAiReady } from '@/lib/ask-ai-server';
import { createLimiter } from '@/lib/ask-limit';
import { getTourCatalogEntry } from '@/lib/tour';
import { clientIp, isBot } from '@/lib/visit-key';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

const Body = z.object({
  question: z.string().trim().min(2).max(200),
  tour: z.string().max(60).optional(),
  before: z.array(z.string().max(200)).max(2).default([])
});

const allowed = createLimiter();

/** 우리 화면에서 온 물음만 — 남의 사이트나 스크립트가 AI 값을 쓰지 못하게 */
const ours = (req: Request) => {
  const origin = req.headers.get('origin');
  try {
    return Boolean(origin) && new URL(origin!).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  } catch {
    return false;
  }
};

/** 고래상어의 AI — 올려 둔 답에서 못 찾은 물음만. answer 가 null 이면 화면은 카카오톡으로 잇는다. */
export async function POST(req: Request) {
  if (!ours(req) || isBot(req.headers.get('user-agent') ?? '')) return NextResponse.json({ answer: null }, { status: 403 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ answer: null }, { status: 400 });
  if (!askAiReady()) return NextResponse.json({ answer: null });
  if (!allowed(clientIp(req.headers) || 'unknown', Date.now())) return NextResponse.json({ answer: null }, { status: 429 });
  const tour = body.data.tour && getTourCatalogEntry(body.data.tour) ? body.data.tour : undefined;
  return NextResponse.json({ answer: await askAi({ ...body.data, tour }) }, { headers: { 'Cache-Control': 'no-store' } });
}
