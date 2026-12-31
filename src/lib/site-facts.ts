import type { AboutContent } from './about';
import { aiEye, type EyeId } from './ai-eye';
import type { AskGuide } from './faq';
import { extractAgeRange, getTourCatalogEntry, isTourPublished, splitLines, type TourDetail } from './tour';

/**
 * 답에 쓸 사실 — 투어 상세와 소개에 이미 적혀 있는 것을, 눌러서 답에 넣을 수 있는 문장으로 뽑는다(순수 함수).
 * 문장 틀만 붙일 뿐 값은 저장된 글자 그대로다. 비공개 투어는 쓰지 않는다.
 */
export type SiteFact = { text: string; from: string; look: EyeId | null };

/** 받침이 있으면 앞, 없으면 뒤 — 숫자·기호로 끝나면 읽는 소리로 고른다 */
function josa(word: string, closed: string, open: string): string {
  const last = word.replace(/[^가-힣0-9a-zA-Z]+$/, '').slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code >= 0 && code < 11172) return code % 28 ? closed : open;
  return /[013678lmn]/i.test(last) ? closed : open;
}

const RULES = /환불|취소|노쇼|허위|불가|지각|문의 주|카카오/;
const clean = (line: string) => line.replace(/^[*@!★\s-]+|[!★\s]+$/g, '').trim();

/** 본문에서 이 물음과 맞는 줄 — 규정·제목·흐름 그림은 뺀다 */
function linesAbout(text: string, words: RegExp | null, max: number): string[] {
  if (!words) return [];
  // 환불·취소를 물은 것이면 그 규정이 곧 답이다
  const rulesAsked = RULES.test(words.source);
  return text
    .split('\n')
    .filter((l) => !/^\s*★/.test(l) && !l.includes('->'))
    .map(clean)
    .filter((l) => l.length >= 12 && l.length <= 160 && words.test(l) && (rulesAsked || !RULES.test(l)))
    .slice(0, max);
}

const sentence = (s: string) => (/[.!?…)]$/.test(s) ? s : `${s}.`);

export function siteFacts(guide: AskGuide, tours: { slug: string; detail: TourDetail }[], about: AboutContent): SiteFact[] {
  const open = tours.flatMap(({ slug, detail }) => {
    const entry = getTourCatalogEntry(slug);
    return entry && isTourPublished(detail) ? [{ name: entry.name, detail }] : [];
  });
  const out: SiteFact[] = [];
  const add = (text: string, from: string, look: EyeId | null) => {
    if (!out.some((f) => f.text === text)) out.push({ text, from, look });
  };

  if (open.length) {
    const names = open.map((t) => t.name).join(', ');
    add(`오키니티에서 ${names}${josa(names, '을', '를')} 할 수 있어요.`, '투어 목록', 'who');
  }
  for (const { name, detail: d } of open) {
    // 여러 투어를 함께 말할 때는 어느 투어 이야기인지 앞에 붙인다
    const of = open.length > 1 ? `${name} ` : '';
    const age = d.age.trim() || (() => {
      const r = extractAgeRange(d.body);
      return r ? `만${r.min}세 ~ 만${r.max}세` : '';
    })();
    if (age) add(`${of}참여할 수 있는 나이는 ${age}${josa(age, '이에요', '예요')}.`, name, 'age');
    const time = d.duration.trim();
    if (time) add(`${of}시간은 ${/[다요]\.?$/.test(time) ? sentence(time) : /가능$/.test(time) ? `${time}해요.` : `${time} 걸려요.`}`, name, 'time');
    const price = [/본문\s?참조/.test(d.price) ? '' : d.price.trim(), d.priceMiddle.trim() && `미들 클래스 ${d.priceMiddle.trim()}`, d.priceLuxury.trim() && `럭셔리 클래스 ${d.priceLuxury.trim()}`].filter(Boolean).join(', ');
    // 가격은 앞세우지 않는다 — 물음이 가격을 찾을 때만
    if (price && guide.looks.includes('price')) add(`${of}요금은 ${price}${josa(price, '이에요', '예요')}.`, name, 'price');
    const included = splitLines(d.included).join(', ');
    if (included) add(`${of}${included}${josa(included, '이', '가')} 포함돼 있어요.`, name, 'gear');
    for (const line of linesAbout(d.body, guide.words, open.length > 1 ? 2 : 4)) {
      if (!guide.looks.includes('price') && /[\d,]+\s?엔/.test(line)) continue;
      add(sentence(line), name, null);
    }
  }
  if (guide.about) {
    // 한국어로 되는지는 소개에 적혀 있다 — 물음의 낱말에 없어도 찾아온다
    const words = guide.looks.includes('lang') ? new RegExp(`${guide.words ? `${guide.words.source}|` : ''}한국어|한국인`) : guide.words;
    for (const line of linesAbout([about.intro, about.body].join('\n'), words, 3)) add(sentence(line), '소개', 'lang');
    for (const s of about.strengths)
      for (const line of linesAbout(`${s.title}\n${s.desc}`, words, 2)) add(sentence(line), '소개', 'lang');
  }
  // 물음에 꼭 있어야 하는 것부터
  const rank = (f: SiteFact) => {
    if (f.look === 'who') return -1;
    const i = f.look ? guide.looks.indexOf(f.look) : -1;
    return i >= 0 ? i : f.look ? 50 : 20;
  };
  return out.map((f, i) => ({ f, i })).sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i).map(({ f }) => f);
}

/** AI가 찾는 것마다 그것을 채울 문장 하나. 한 문장이 여럿을 채우면 묶고, 채울 문장이 없으면 fact 가 null. */
export type LookFill = { looks: EyeId[]; fact: SiteFact | null };

export function fillLooks(looks: EyeId[], facts: SiteFact[]): LookFill[] {
  const out: LookFill[] = [];
  const fills = (f: SiteFact, id: EyeId) => aiEye(f.text, [id])[0].found !== null;
  for (const id of looks) {
    const has = out.find((g) => g.fact && fills(g.fact, id));
    if (has) {
      has.looks.push(id);
      continue;
    }
    const fact = facts.find((f) => f.look === id && fills(f, id)) ?? facts.find((f) => fills(f, id)) ?? null;
    out.push({ looks: [id], fact });
  }
  return out;
}
