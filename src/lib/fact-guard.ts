import { CLAIMS, CREATURES, PLACES, SEA_STATE, groupsIn } from './sea-words';

/**
 * 사실 검사 — AI가 다듬은 글에 우리가 적지 않은 사실이 끼어들지 못하게 한다. 순수 함수.
 * 근거(source)에 없는 숫자·장소·만난 것·바다 상태·자격과 약속이 든 문장은 통째로 뺀다.
 * 사실 낱말은 아니지만 근거에 없던 말은 freshWords 로 표시해 본인이 눈으로 확인한다.
 */

/** "15m", "2시간", "6,000엔", "만10세" → 값만(쉼표·공백 무시) */
function numbers(text: string): string[] {
  return [...text.replace(/(\d),(?=\d{3})/g, '$1').matchAll(/\d+(?:\.\d+)?/g)].map((m) => String(Number(m[0])));
}

const COUNT_WORDS: [RegExp, string][] = [
  [/(?:^|\s)(?:한|하나)\s?(?:분|명|마리|번|시간|대|척)/, '1'],
  [/(?:^|\s)(?:두|둘)\s?(?:분|명|마리|번|시간|대|척)/, '2'],
  [/(?:^|\s)(?:세|셋)\s?(?:분|명|마리|번|시간|대|척)/, '3'],
  [/(?:^|\s)(?:네|넷)\s?(?:분|명|마리|번|시간|대|척)/, '4'],
  [/(?:^|\s)다섯\s?(?:분|명|마리|번|시간|대|척)/, '5']
];
const allNumbers = (text: string) => [...numbers(text), ...COUNT_WORDS.filter(([re]) => re.test(text)).map(([, n]) => n)];

/** 근거에 없는 사실들(화면에 보일 말) */
export function unknownFacts(text: string, source: string): string[] {
  const known = new Set(allNumbers(source));
  const out = allNumbers(text).filter((n) => !known.has(n));
  for (const groups of [PLACES, CREATURES, SEA_STATE, CLAIMS]) {
    const ours = groupsIn(source, groups);
    out.push(...groupsIn(text, groups).filter((g) => !ours.includes(g)));
  }
  // 영문 이름(업체·브랜드)
  const latin = (s: string) => new Set((s.match(/[A-Za-z]{3,}/g) ?? []).map((w) => w.toLowerCase()));
  const mine = latin(source);
  for (const w of latin(text)) if (!mine.has(w) && !['okinity', 'okinawa', 'padi'].includes(w)) out.push(w);
  return [...new Set(out)];
}

/** 문장으로 — 줄바꿈은 지키고 마침표·느낌표·물음표 뒤에서 나눈다(15.5m 같은 소수점은 나누지 않는다). */
function sentences(line: string): string[] {
  return line.match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+(?=\S)[^.!?]*)*[.!?]*\s*/g) ?? [line];
}

/** 근거에 없는 사실이 든 문장을 뺀다. removed: 뺀 문장과 까닭 */
export function keepKnown(text: string, source: string): { text: string; removed: { sentence: string; why: string[] }[] } {
  const removed: { sentence: string; why: string[] }[] = [];
  const lines = text.split('\n').map((line) => {
    if (!line.trim()) return '';
    return sentences(line)
      .filter((s) => {
        const why = unknownFacts(s, source);
        if (why.length) removed.push({ sentence: s.trim(), why });
        return !why.length;
      })
      .join('')
      .trimEnd();
  });
  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), removed };
}

/** 뜻이 없는 이음말·말끝 — 새로 들어와도 사실이 아니다 */
const PLAIN =
  /^(그리고|그래서|하지만|그런데|오늘|이날|이번|저희|우리|함께|모두|정말|아주|조금|많이|더욱|다음|손님|여러분|투어|기록|안내|진행|바다|오키니티|오키나와|했습|했어|있었|있어|있습|이에|예요|입니|합니|해요|하고|하는|하며|에서|으로|까지|부터|처럼|수도|드려|주세|보세|만났|만나|즐거|즐기|준비|시작|마무)/;

/** 근거에 없던 말(두 글자 이상) — 사실은 아니어도 본인이 확인하게 밑줄로 보인다. */
export function freshWords(text: string, source: string): string[] {
  const has = source.replace(/\s+/g, '');
  const out = (text.match(/[가-힣]{2,}/g) ?? []).filter((w) => !PLAIN.test(w) && !has.includes(w.slice(0, 2)));
  return [...new Set(out)];
}
