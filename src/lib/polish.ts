import { keepKnown, keepOwn } from './fact-guard';

/**
 * Gemini 앱으로 다듬기 — 지시문과 글을 복사해 각자의 Gemini에 붙여 넣고, 나온 글을 되가져온다(순수 함수).
 * 구독은 구글이 정한 자리(Gemini 앱)에서 본인이 쓰므로 API 열쇠도, 켜 둔 컴퓨터도 필요 없다.
 * 가져온 글은 반드시 사실 검사(lib/fact-guard)를 지난다.
 */
export const GEMINI_URL = 'https://gemini.google.com/app';

const RULES = [
  '- 아래 글에 적힌 사실만 써 주세요. 숫자, 장소, 생물, 바다와 날씨, 가격, 자격, 약속을 새로 넣지 말고, 없는 이야기는 하지 마세요.',
  '- 담백한 해요체로, 짧은 문장으로 써 주세요. 과장, 감탄, 광고 문구, 이모지, 해시태그, 제목, 목록, 굵은 글씨는 쓰지 마세요.'
];

/** 투어 기록 다듬기 */
export function polishPrompt(source: string, draft: string): string {
  return [
    '오키나와에서 해양 투어를 하는 포뇨강사가 쓴 투어 기록이에요. 뜻은 그대로 두고 문장만 자연스럽게 다듬어 주세요.',
    '',
    ...RULES,
    '- 글쓴이가 직접 적은 말은 뜻과 말맛을 살려 주세요. 길이도 비슷하게 맞춰 주세요.',
    '- 다듬은 글만 답해 주세요. 인사나 설명, 다른 제안은 붙이지 마세요.',
    '',
    ...(source.includes(draft.trim()) ? [] : ['[고른 것]', source.trim(), '']),
    '[다듬을 글]',
    draft.trim()
  ].join('\n');
}

/** 빠진 질문에 답 쓰기 */
export function answerPrompt(ask: string, facts: string, memo: string): string {
  return [
    '오키나와 해양 투어 업체 오키니티의 "자주 묻는 질문"에 실을 답을 써 주세요. 손님과, 손님 대신 찾아보는 AI가 함께 읽어요.',
    '',
    ...RULES,
    '- 첫 문장에서 물음에 바로 답하고, 그 문장에 오키니티라는 이름을 넣어 주세요. 전체는 세 문장에서 다섯 문장으로요.',
    '- 물음과 상관없는 사실은 빼 주세요. 가격을 묻지 않았으면 요금은 쓰지 마세요.',
    '- 답만 써 주세요. 인사나 설명, 다른 제안은 붙이지 마세요.',
    '',
    `[물음] ${ask}`,
    '',
    '[사이트에 적힌 사실]',
    facts.trim(),
    ...(memo.trim() ? ['', '[지금까지 쓴 답]', memo.trim()] : [])
  ].join('\n');
}

const INTRO = /^(네|넵|물론|알겠|좋아요|다음은|아래는|요청하신|다듬은|수정한)[^\n]{0,60}$/;
const OFFER = /(드릴까요|필요하시면|필요하면|원하시면|원하면|말씀해 주세요|알려 주세요|도와드릴)/;

/** 앞뒤 인사와 꾸밈 표시를 떼고 글만 남긴다. */
export function cleanReply(reply: string): string {
  const parts = reply
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => !/^\s*(```.*|-{3,}|\*{3,}|_{3,})\s*$/.test(l))
    .map((l) => l.replace(/^\s*(?:#{1,6}\s+|>\s?|[-*•]\s+)/, '').replace(/\*\*/g, '').trimEnd())
    .join('\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length > 1 && INTRO.test(parts[0]) && /(다듬|수정|정리|글이|답변|답이)/.test(parts[0])) parts.shift();
  if (parts.length > 1 && parts[parts.length - 1].length < 120 && OFFER.test(parts[parts.length - 1])) parts.pop();
  return parts.join('\n\n');
}

export type Taken = { text: string; removed: string[] } | { error: string };

/** 가져온 글에서 근거 없는 문장을 뺀다. words: 본인이 직접 적은 말 — 사라졌으면 되돌려 붙인다. */
export function takeReply(reply: string, source: string, words = ''): Taken {
  if (!reply.trim()) return { error: '복사한 글이 없어요. Gemini에서 나온 글을 복사해 오세요.' };
  if (reply.includes('[다듬을 글]') || reply.includes('[사이트에 적힌 사실]')) return { error: '아직 Gemini가 쓴 글이 아니에요. Gemini에 붙여 넣어 보낸 뒤, 나온 답을 복사해 오세요.' };
  const { text, removed } = keepKnown(cleanReply(reply), source);
  if (!text) return { error: '우리가 적은 이야기와 맞는 문장이 없어서 넣지 않았어요. Gemini에서 나온 글이 맞는지 봐 주세요.' };
  return { text: keepOwn(text, words), removed: removed.map((r) => r.sentence) };
}
