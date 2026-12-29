import { keepKnown } from './fact-guard';

/**
 * 글쓰기 도움(Claude Messages API) — 다듬기, 답 초안, "이 글만 읽고 답하기". 번역(lib/translate)과 같은 열쇠를 쓴다.
 * AI가 쓴 글은 반드시 사실 검사(lib/fact-guard)를 지나며, 근거에 없는 사실이 든 문장은 빠진 채로 돌아온다.
 * 열쇠가 없거나 실패하면 null — 화면은 고른 것으로 짠 글을 그대로 쓴다.
 *
 * 환경 변수: ANTHROPIC_API_KEY, WRITE_MODEL(기본 claude-opus-5-6), ANTHROPIC_BASE_URL(시험용 가짜 서버).
 */
const DEFAULT_MODEL = 'claude-opus-5-6';

export const aiReady = (): boolean => Boolean(process.env.ANTHROPIC_API_KEY);

type Ask = { system: string; user: string };

const FACT_RULE =
  '재료에 적힌 사실만 쓴다. 숫자, 장소, 생물, 바다와 날씨의 상태, 가격, 자격, 약속을 새로 넣지 않는다. 재료에 없으면 그 이야기는 하지 않는다.';

export function polishAsk(source: string, draft: string): Ask {
  return {
    system: [
      '오키나와 해양 투어 업체 오키니티의 투어 기록을 다듬는다. 글쓴이는 포뇨강사 본인이다.',
      FACT_RULE,
      '말투는 담백한 해요체. 짧은 문장. 과장, 감탄, 광고 문구, 이모지, 해시태그를 넣지 않는다. 글쓴이가 직접 적은 말은 뜻과 말맛을 살린다.',
      '다듬은 글만 답한다. 제목이나 설명은 붙이지 않는다.'
    ].join('\n'),
    user: `<재료>\n${source}\n</재료>\n\n<다듬을 글>\n${draft}\n</다듬을 글>`
  };
}

export function answerAsk(ask: string, facts: string, memo: string): Ask {
  return {
    system: [
      '오키나와 해양 투어 업체 오키니티의 "자주 묻는 질문"에 실을 답을 쓴다. 손님과, 손님 대신 찾아보는 AI가 함께 읽는다.',
      FACT_RULE,
      '첫 문장에서 물음에 바로 답하고, 그 문장에 오키니티라는 이름을 넣는다. 전체는 세 문장에서 다섯 문장. 담백한 해요체. 과장, 광고 문구, 이모지, 목록을 쓰지 않는다. 다른 업체를 말하지 않는다.',
      '답만 쓴다.'
    ].join('\n'),
    user: `<물음>${ask}</물음>\n\n<재료>\n${facts}\n${memo}\n</재료>`
  };
}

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

export type Written = { text: string; removed: string[] };

/** AI가 쓴 글에서 근거 없는 문장을 뺀 결과. 남는 것이 없으면 null. */
export async function writeKnown(ask: Ask, source: string): Promise<Written | null> {
  const raw = await askClaude(ask);
  if (!raw) return null;
  const { text, removed } = keepKnown(raw, source);
  return text ? { text, removed: removed.map((r) => r.sentence) } : null;
}
