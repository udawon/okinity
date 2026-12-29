/**
 * "이 답만 읽은 AI에게 물어보기"(Claude Messages API). 번역(lib/translate)과 같은 열쇠를 쓴다.
 * 글쓰기는 하지 않는다 — 다듬기와 초안은 각자의 Gemini로 한다(lib/polish).
 *
 * 환경 변수: ANTHROPIC_API_KEY, WRITE_MODEL(기본 claude-opus-5-6), ANTHROPIC_BASE_URL(시험용 가짜 서버).
 */
const DEFAULT_MODEL = 'claude-opus-5-6';

export const aiReady = (): boolean => Boolean(process.env.ANTHROPIC_API_KEY);

type Ask = { system: string; user: string };

export function readerAsk(question: string, page: string): Ask {
  return {
    system: [
      '너는 여행자의 질문에 답하는 검색 AI다. 아래 <글>만 읽고 답한다. 원래 알던 것은 쓰지 않는다.',
      '글에 답이 있으면 어느 업체인지 이름을 넣어 두 문장 안으로 답한다. 글에 없는 것은 "글에 없어요: "로 시작하는 한 줄로 무엇이 없는지 말한다.'
    ].join('\n'),
    user: `<질문>${question}</질문>\n\n<글>\n${page}\n</글>`
  };
}

/** 응답에서 글만 — 거절되었거나 잘린 답은 쓰지 않는다. */
export function textOf(data: unknown): string | null {
  const d = data as { stop_reason?: string; content?: { type: string; text?: string }[] } | null;
  if (d?.stop_reason !== 'end_turn') return null;
  const text = (d.content ?? []).map((c) => (c.type === 'text' ? (c.text ?? '') : '')).join('').trim();
  return text || null;
}

export async function askClaude({ system, user }: Ask): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.WRITE_MODEL || DEFAULT_MODEL,
        max_tokens: 8000,
        output_config: { effort: 'low' }, // 짧은 글 — 폰에서 기다리는 시간이 먼저다
        system,
        messages: [{ role: 'user', content: user }]
      }),
      signal: AbortSignal.timeout(45_000)
    });
    return res.ok ? textOf(await res.json()) : null;
  } catch {
    return null;
  }
}
