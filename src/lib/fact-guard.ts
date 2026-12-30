import { CLAIMS, CREATURES, PLACES, SEA_STATE, groupsIn } from './sea-words';

/**
 * 사실 검사 — AI가 다듬은 글에 우리가 적지 않은 사실이 끼어들지 못하게 한다. 순수 함수.
 *  1. 근거(source)에 없는 숫자·장소·만난 것·바다 상태·자격과 약속이 든 문장은 통째로 뺀다.
 *  2. 숫자와 약속은 그것을 말한 바로 그 문장과 같은 이야기일 때만 남긴다. 다른 항목의 "3,000엔"이나 "무료"를 가져다 붙인 문장은 뺀다.
 *  3. 근거에 없던 말이 대부분인 문장도 뺀다. 한두 마디 새로 든 말은 freshWords 로 표시해 본인이 눈으로 확인한다.
 * 근거의 줄 앞에 [투어 이름]을 붙이면 그 줄이 어느 투어의 이야기인지 안다.
 */

/** 숫자와 세는 말 — "1인"과 "1명"처럼 같은 뜻은 하나로 */
type Num = { value: string; unit: string; plus: boolean };
const SAME: Record<string, string> = { 인: '명', 분: '분', 살: '세', 번: '회', 미터: 'm', 달: '개월' };
const NUMBER = /(\+\s?)?(\d+(?:\.\d+)?)\s?(시간|일차|개월|미터|세트|만\s?엔|분|일|박|엔|원|명|인|회|번|장|마리|척|대|세|살|년|월|개|종|m|도|%)?/g;
const plainNumbers = (text: string) => text.replace(/(\d),(?=\d{3})/g, '$1');

const COUNT_WORDS: [RegExp, string][] = [
  [/(?:^|\s)(?:한|하나)\s?(분|명|마리|번|시간|대|척)/, '1'],
  [/(?:^|\s)(?:두|둘)\s?(분|명|마리|번|시간|대|척)/, '2'],
  [/(?:^|\s)(?:세|셋)\s?(분|명|마리|번|시간|대|척)/, '3'],
  [/(?:^|\s)(?:네|넷)\s?(분|명|마리|번|시간|대|척)/, '4'],
  [/(?:^|\s)다섯\s?(분|명|마리|번|시간|대|척)/, '5']
];
function numbersIn(text: string): Num[] {
  const out: Num[] = [...plainNumbers(text).matchAll(NUMBER)].map((m) => ({ value: String(Number(m[2])), unit: SAME[m[3]] ?? m[3] ?? '', plus: Boolean(m[1]) }));
  for (const [re, value] of COUNT_WORDS) {
    const m = re.exec(text);
    if (m) out.push({ value, unit: m[1] === '분' ? '명' : (SAME[m[1]] ?? m[1]), plus: false });
  }
  return out;
}
const sameNumber = (a: Num, b: Num) => a.value === b.value && (!a.unit || !b.unit || a.unit === b.unit);

/** 근거에 없는 사실들(화면에 보일 말) */
export function unknownFacts(text: string, source: string): string[] {
  const known = numbersIn(source);
  const out = numbersIn(text)
    .filter((n) => !known.some((k) => sameNumber(n, k)))
    .map((n) => n.value);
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

/** 뜻이 없는 이음말·말끝 — 새로 들어와도 사실이 아니다 */
const PLAIN =
  /^(그리고|그래서|하지만|그런데|오늘|이날|이번|저희|우리|함께|모두|정말|아주|조금|많이|더욱|다음|손님|여러분|투어|기록|안내|진행|바다|오키니티|오키나와|했습|했어|있었|있어|있습|이에|예요|입니|합니|해요|돼요|하고|하는|하며|에서|으로|까지|부터|처럼|수도|드려|주세|보세|만났|만나|즐거|즐기|준비|시작|마무|참여|때는|챙겨|챙기|오시|오실)/;

/** 한 글자 말 뒤에 붙는 조사와 말끝 — "물을", "때는", "먹었어요" */
const ENDING = /^[은는이가을를도에의와과만었았였어아음고지던다]/;

/** 근거에 없던 말(두 글자 이상) — 사실은 아니어도 본인이 확인하게 밑줄로 보인다. 조사나 말끝만 바뀐 말은 새 말이 아니다. */
export function freshWords(text: string, source: string): string[] {
  const has = source.replace(/\s+/g, '');
  const tokens = source.match(/[가-힣]+/g) ?? [];
  const said = (w: string) => (w.length === 2 ? ENDING.test(w[1]) : /^.(?:[었았였]|[어아][요서])/.test(w)) && tokens.some((t) => t.endsWith(w[0]) || (t[0] === w[0] && ENDING.test(t.slice(1))));
  // 숫자에 붙은 세는 말("5세부터")은 숫자 검사가 본다
  const out = (text.replace(NUMBER, ' ').match(/[가-힣]{2,}/g) ?? []).filter((w) => !PLAIN.test(w) && !has.includes(w.slice(0, 2)) && !said(w));
  return [...new Set(out)];
}

// ── 같은 이야기인지 ─────────────────────────────────────────────────

/** 무엇에 대한 말인지 알려 주는 낱말(앞 두 글자). 숫자와 세는 말, 이음말은 뺀다. */
function topics(text: string): string[] {
  const words = plainNumbers(text).replace(/[+~-]?\s?\d[^\s,/()]*/g, ' ').match(/[가-힣]{2,}/g) ?? [];
  return [...new Set(words.filter((w) => !PLAIN.test(w) && !(w.length === 2 && /[은는이가을를도에의로와과만인]$/.test(w))).map((w) => w.slice(0, 2)))];
}
/** 말끝이 달라도 같은 말 — "걸리고"와 "걸려요"는 첫 글자와 다음 글자의 첫소리가 같다 */
const root = (w: string) => w[0] + String(Math.floor((w.charCodeAt(1) - 0xac00) / 588));
const says = (text: string, topic: string) => text.replace(/\s+/g, '').includes(topic) || (text.match(/[가-힣]{2,}/g) ?? []).some((w) => root(w) === root(topic));

/** 한 문장을 이야기 하나씩으로 — "약 2시간 걸리고, 요금은 6,000엔" */
const clauses = (text: string) => plainNumbers(text).split(/\s*[,;]\s*|\s+\/\s+|(?<=[가-힣](?:고|며|지만|는데))\s+|(?<=[.!?])\s+/).filter((c) => c.trim());

type Ground = { head: string; text: string; rest: string };
function groundsOf(source: string): Ground[] {
  const lines = source.split('\n').map((line) => /^\[(.+?)\]\s*(.*)$/.exec(line) ?? [line, '', line]);
  const names = [...new Set(lines.map((m) => m[1]).filter(Boolean))].sort((a, b) => b.length - a.length);
  return lines.flatMap(([, head, line]) => {
    // 투어 이름은 사실이 아니다 — 목록에 적힌 "4시간 체험낚시"가 "4시간 걸려요"의 근거가 되지 않게
    const parts = clauses(names.reduce((t, n) => t.replaceAll(n, ' '), line));
    return parts.map((text, i) => ({ head, text, rest: parts.filter((_, j) => j !== i).join(' ') }));
  });
}

/** 항목 이름 — 이것이 어긋나는 것만으로 다른 이야기라고 보지는 않는다 */
const LABEL = /^(요금|가격|비용|시간|나이)/;
/** 무엇에 대한 것인지 말하지 않으면 거짓이 되기 쉬운 약속 */
const LOOSE = ['무료', '할인', '환불', '보장', '예약금', '없어'];

/** 투어 이름을 통째로 말했으면 그 이름 — "6시간 5종낚시"의 6은 시간이 아니라 이름이다 */
const nameIn = (text: string, heads: string[]): string => heads.filter((h) => text.includes(h)).sort((a, b) => b.length - a.length)[0] ?? '';

/** 이 조각의 숫자와 약속 가운데, 같은 이야기를 하는 근거가 없는 것들 */
function strayFacts(said: string, subject: string[], everything: Ground[], name: string): string[] {
  // 이름을 통째로 말한 투어가 있으면 그 투어에 적힌 것만 근거가 된다
  const grounds = name ? everything.filter((g) => g.head === name || !g.head) : everything;
  const clause = name ? said.replaceAll(name, ' ') : said;
  const heads = [...new Set(grounds.map((g) => g.head).filter(Boolean))];
  const own = topics(clause);
  const named = own.some((t) => heads.some((h) => says(h, t)));
  const more = /추가|더|\+/.test(clause);

  const backed = (has: (g: Ground) => boolean, skip: string[], alone: () => boolean) => {
    const about = own.filter((t) => !skip.some((w) => w.startsWith(t)));
    return grounds.some((g) => {
      const whole = `${g.head} ${g.text}`;
      if (!has(g)) return false;
      // 여러 투어를 함께 말할 때는 어느 투어 이야기인지 이어서 본다
      if (g.head && heads.length > 1 && !named && !(subject.length && subject.every((t) => says(g.head, t)))) return false;
      const missing = about.filter((t) => !says(whole, t));
      if (missing.some((t) => heads.some((h) => says(h, t)) || (!LABEL.test(t) && says(g.rest, t)))) return false;
      return about.length ? (about.length - missing.length) * 2 >= about.length : alone();
    });
  };

  const out: string[] = [];
  const date = /\d+월\s?\d+일|(?:19|20)\d\d년/.test(clause);
  for (const n of numbersIn(clause)) {
    if (date && ['년', '월', '일'].includes(n.unit)) continue;
    const alone = () => new Set(grounds.flatMap((g) => numbersIn(g.text)).filter((k) => k.unit === n.unit).map((k) => k.value)).size === 1;
    if (!backed((g) => numbersIn(name ? g.text : `${g.head} ${g.text}`).some((k) => sameNumber(n, k) && (!k.plus || more)), [], alone)) out.push(n.value + n.unit);
  }
  for (const group of CLAIMS) {
    const [name] = groupsIn(clause, [group]);
    if (name && !backed((g) => groupsIn(`${g.head} ${g.text}`, [group]).length > 0, group, () => !LOOSE.includes(name))) out.push(name);
  }
  return out;
}

/** 근거에 없는 사실이 든 문장을 뺀다. removed: 뺀 문장과 까닭 */
export function keepKnown(text: string, source: string): { text: string; removed: { sentence: string; why: string[] }[] } {
  const removed: { sentence: string; why: string[] }[] = [];
  const grounds = groundsOf(source);
  const heads = grounds.map((g) => g.head).filter(Boolean);
  let subject: string[] = [];
  let name = '';
  const why = (sentence: string): string[] => {
    if (source.includes(sentence.trim())) return []; // 우리가 적은 문장 그대로
    const unknown = unknownFacts(sentence, source);
    const stray: string[] = [];
    for (const c of clauses(sentence)) {
      const named = topics(c).filter((t) => heads.some((h) => says(h, t)));
      const whole = nameIn(c, heads);
      if (whole || named.length) name = whole; // 다른 투어를 말하기 시작하면 앞의 이름은 잊는다
      if (named.length) subject = named;
      stray.push(...strayFacts(c, subject, grounds, name));
    }
    if (unknown.length || stray.length) return unknown.length ? unknown : [...new Set(stray)];
    const all = topics(sentence);
    const fresh = all.filter((t) => !says(source, t));
    return fresh.length >= 2 && fresh.length * 2 > all.length ? fresh : [];
  };
  const lines = text.split('\n').map((line) => {
    if (!line.trim()) return '';
    return sentences(line)
      .filter((s) => {
        const reasons = why(s);
        if (reasons.length) removed.push({ sentence: s.trim(), why: reasons });
        return !reasons.length;
      })
      .join('')
      .trimEnd();
  });
  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), removed };
}

/** 다듬는 사이에 본인이 적은 말이 사라졌으면 적은 그대로 되돌려 붙인다. */
export function keepOwn(text: string, words: string): string {
  const own = words.trim();
  if (!own || text.includes(own)) return text;
  const said = topics(own);
  const left = said.filter((t) => says(text, t)).length;
  return said.length && left * 2 >= said.length ? text : `${text}\n\n${own}`.trim();
}
