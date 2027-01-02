import { z } from 'zod';
import { displayTitle, postTourSlug, type BlogPost } from './blog';
import { eventLine, eventState, periodText, tourNames, type SeaEvent } from './events';
import { liveFaq, type FaqItem } from './faq';
import { isPlain, seedOf } from './photo-seeds';
import { getTourCatalogEntry } from './tour';
import { taggedUrl, type TagNames } from './traffic-source';

/**
 * 카드뉴스 — 투어 기록·자주 묻는 질문·행사에서 초안을 만든다(순수 모듈).
 * 사실은 강사가 적은 글과 올려 둔 답에서만 가져온다. 문장을 지어내지 않으므로 기록에 없는 일이 적힐 수 없다.
 * 손님 얼굴이 나오는 사진은 "SNS에 써도 된다고 하셨어요" 표시가 있는 기록에서만 쓴다.
 * 초안은 저장하지 않고 그때그때 만들고, 고치거나 올린 것만 site_content 'sns_cards' 에 남긴다.
 */
export const CARDS_KEY = 'sns_cards';
/** 얼굴이 안 보인다고 표시한 사진들. value: { plain: string[] } */
export const MARKS_KEY = 'photo_marks';

export const PLACES = ['instagram', 'naver', 'tiktok', 'kakao'] as const;
export type Place = (typeof PLACES)[number];
export const PLACE_NAMES: Record<Place, string> = { instagram: '인스타그램', naver: '네이버 블로그', tiktok: '틱톡', kakao: '카카오톡 채널' };

const ShotSchema = z.object({
  url: z.string().min(1).max(500),
  /** 사진 위에 얹는 한마디(정보 카드에서는 물음) */
  head: z.string().max(80).default(''),
  line: z.string().max(240).default(''),
  /** 잘라 쓸 자리 0~1. 없으면 사진을 읽어 정한다 */
  fx: z.number().min(0).max(1).optional(),
  fy: z.number().min(0).max(1).optional(),
  /** 글자리. 없으면 사진의 조용한 곳 */
  at: z.enum(['top', 'bottom']).optional()
});
export type Shot = z.infer<typeof ShotSchema>;

const SentSchema = z.object({ on: z.string(), url: z.string().max(500).default(''), id: z.string().max(80).default('') });
export const CardSchema = z.object({
  code: z.string().regex(/^[a-z0-9]{3,12}$/),
  kind: z.enum(['log', 'info', 'event']),
  from: z.string().max(80),
  title: z.string().trim().min(1).max(60),
  sub: z.string().max(60).default(''),
  shots: z.array(ShotSchema).min(1).max(12),
  caption: z.string().max(2200).default(''),
  /** 이 카드가 데려갈 투어. 비면 홈 */
  slug: z.string().max(60).default(''),
  state: z.enum(['draft', 'approved', 'skip']).default('draft'),
  on: z.string().default(''),
  /** 링크 모음에 보일 표지 */
  cover: z.string().max(500).default(''),
  sent: z.object({ instagram: SentSchema.optional(), naver: SentSchema.optional(), tiktok: SentSchema.optional(), kakao: SentSchema.optional() }).default({})
});
export type Card = z.infer<typeof CardSchema>;

export function parseCards(raw: unknown): Card[] {
  const items = (raw as { items?: unknown } | null | undefined)?.items;
  return Array.isArray(items) ? items.flatMap((i) => CardSchema.safeParse(i).data ?? []) : [];
}
export function parseMarks(raw: unknown): string[] {
  const v = (raw as { plain?: unknown } | null | undefined)?.plain;
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}
export const putCard = (items: Card[], next: Card): Card[] =>
  items.some((c) => c.code === next.code) ? items.map((c) => (c.code === next.code ? next : c)) : [next, ...items];

/** 같은 원본에서는 언제나 같은 코드 — 초안을 저장하지 않아도 꼬리표가 바뀌지 않는다. */
export function cardCode(kind: Card['kind'], from: string): string {
  let h = 0x811c9dc5;
  for (const ch of `${kind}:${from}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return `c${h.toString(36)}`;
}

// ── 글 고르기 ─────────────────────────────────────────────────────────

const md = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

export const sentences = (text: string): string[] =>
  text
    .split(/\n+|(?<=[다요까죠니]\s?[.!?])\s+|(?<=[!?])\s+/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter((s) => s.length > 5);

/** 카드에 크게 얹으면 들뜬 마음이 식는 문장 */
const COLD = /못|없었|없을|없는|없습|않|추웠|춥|중지|취소|태풍|아쉽|강풍|강한 바람|높은 파도|무서/;
/** 제목이 이미 말한 것 — "오늘은 … 진행했습니다" */
const SAID = /(투어|다이빙|스노클링|낚시|요트)[^.]{0,8}(을|를)?\s?(진행|했)/;
/** 앞 문장이 있어야 뜻이 통하는 말 */
const TIED = /^(대신|따라서|그래서|하지만|그런데|또한|그리고|그 덕|덕분에|특히|이때|그로)/;
const ALIVE = /만났|만나|보았|봤|거북|니모|상어|물고기|산호|맑|투명|잔잔|시야|수온|즐겁|신나|처음|웃|반짝|노을|빛/g;
export const LINE_MAX = 46;

/** 강사가 적은 글에서 사진 위에 얹을 문장 — 그대로 옮기고, 본 것과 바다 이야기를 먼저 고른다. */
export function pickLines(text: string, count: number): string[] {
  const all = sentences(text).map((s, i) => ({ s, i }));
  const good = all.filter(({ s }) => s.length <= LINE_MAX && !COLD.test(s) && !SAID.test(s) && !TIED.test(s));
  return good
    .map((x) => ({ ...x, score: (x.s.match(ALIVE)?.length ?? 0) * 2 - x.s.length / 40 }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, count))
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s);
}

/** 답의 앞부분 — 문장을 자르지 않고 한 장에서 읽을 만큼만. */
export function gist(answer: string, max = 92): string {
  let out = '';
  for (const s of sentences(answer)) {
    if (out && out.length + s.length + 1 > max) break;
    out = out ? `${out} ${s}` : s;
  }
  return out;
}

const SPOTS = ['고릴라춉', '이난비시', '만자모'];
const WIDE = '오키나와 본섬';
const WHERE = ['푸른동굴', '마에다비치', '마에다플랫', '치비시', '케라마', '토나키섬', ...SPOTS, WIDE];
const KINDS: [RegExp, string][] = [
  [/펀다이빙/, '펀다이빙'], [/체험다이빙/, '체험다이빙'], [/스쿠버|다이빙/, '다이빙'], [/스노클링/, '스노클링'], [/낚시/, '배낚시'], [/크루즈|요트/, '요트']
];
const textOf = (post: BlogPost) => post.blocks.flatMap((b) => (b.type === 'text' ? [b.value] : [])).join('\n').trim();

/** 이 기록은 어디서 무엇을 한 날인지 — 제목에서만 읽는다. */
export function placeAndKind(post: BlogPost): { place: string; kind: string } {
  const t = displayTitle(post.title);
  const slug = postTourSlug(post);
  const name = slug ? (getTourCatalogEntry(slug)?.name ?? '') : '';
  // 제목이 "오키나와 본섬"처럼 넓으면 강사가 글에 적은 포인트 이름을 쓴다
  const named = WHERE.find((w) => t.includes(w)) ?? '';
  const exact = named === WIDE || !named ? SPOTS.find((w) => textOf(post).includes(w)) : undefined;
  return {
    place: exact ?? (named || (WHERE.find((w) => name.includes(w)) ?? '')),
    kind: (KINDS.find(([re]) => re.test(t)) ?? KINDS.find(([re]) => re.test(name)))?.[1] ?? ''
  };
}

const TAGS: Record<string, string[]> = {
  snorkeling: ['오키나와스노클링', '푸른동굴'], diving: ['오키나와다이빙', '체험다이빙'], padi: ['오키나와다이빙', '오픈워터'], fishing: ['오키나와낚시', '선상낚시'], yacht: ['오키나와요트', '케라마']
};
function tags(slug: string, place: string): string {
  const own = TAGS[getTourCatalogEntry(slug)?.categoryId ?? ''] ?? [];
  return [...new Set(['오키나와', '오키나와여행', ...own, place.replace(/\s/g, ''), '오키니티'])].filter(Boolean).slice(0, 7).map((t) => `#${t}`).join(' ');
}
const WAY = '투어와 예약은 프로필 링크에 있어요.';

// ── 투어 기록 → 카드 ───────────────────────────────────────────────────

export type PhotoRow = { url: string; ok: boolean };
/** 이 기록의 사진들과, SNS에 써도 되는지 */
export function photosOf(post: BlogPost, marks: string[]): PhotoRow[] {
  return post.blocks.flatMap((b) => (b.type === 'image' && b.url ? [{ url: b.url, ok: Boolean(post.snsOk) || marks.includes(b.url) || isPlain(b.url) }] : []));
}
export const MIN_PHOTOS = 2;
const MAX_PHOTOS = 7;

export function logCard(post: BlogPost, marks: string[]): Card | null {
  const photos = photosOf(post, marks).filter((p) => p.ok);
  const { place, kind } = placeAndKind(post);
  if (photos.length < MIN_PHOTOS || (!place && !kind)) return null;
  const star = photos.find((p) => seedOf(p.url)?.star);
  const text = textOf(post);
  // 거북이가 찍힌 것이 확인된 사진이면 그 사진이 표지고, 그것이 제목이다
  const title = star && place ? `${place}에서 만난 ${seedOf(star.url)!.star}` : place ? `${md(post.date)}, ${place}` : `${md(post.date)}의 ${kind}`;
  const sub = [star && place ? md(post.date) : '', kind].filter(Boolean).join(' · ');
  const order = star ? [star, ...photos.filter((p) => p !== star)] : photos;
  const used = order.slice(0, MAX_PHOTOS);
  const lines = pickLines(text, Math.min(3, used.length - 1));
  // 말은 한 장 걸러 하나 — 사진만 보이는 장이 사이에 있게
  const step = lines.length && (used.length - 1) / lines.length >= 2 ? 2 : 1;
  const shots: Shot[] = used.map((p, i) => {
    const s = seedOf(p.url);
    const k = i ? (i - 1) / step : -1;
    return { url: p.url, head: '', line: Number.isInteger(k) ? (lines[k] ?? '') : '', ...(s ? { fx: s.fx, fy: s.fy } : {}) };
  });
  const slug = postTourSlug(post) ?? '';
  const first = `${md(post.date)}, ${[place, kind].filter(Boolean).join(' ')}.`;
  return {
    code: cardCode('log', post.id), kind: 'log', from: post.id, title, sub, shots, slug,
    caption: [first, clip(text, 1200), WAY, tags(slug, place)].filter(Boolean).join('\n\n'),
    state: 'draft', on: '', cover: '', sent: {}
  };
}

/** 문장을 자르지 않고 줄인다 */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('\n')) + 1).trim();
}

// ── 자주 묻는 질문 → 카드 ──────────────────────────────────────────────

/** asks: 싣는 차례대로. air: 물 밖 사진만(낚시 이야기 옆에 거북이를 두지 않는다) */
type Topic = { id: string; title: string; sub: string; slug: string; asks: RegExp[]; air?: true };
const TOPICS: Topic[] = [
  { id: 'first', title: '바다가 처음이라면', sub: '오키나와 스노클링 · 체험다이빙', slug: 'blue-cave-snorkeling', asks: [/물이 무서/, /수영을 못/, /자격증이 없/, /들어가기 전에 연습/, /몇 m까지/, /강사 한 명/] },
  { id: 'pack', title: '배 타기 전에 챙길 것', sub: '오키나와 바다 투어', slug: 'blue-cave-snorkeling', asks: [/챙겨 가면/, /장비는 따로/, /안경을/, /제 카메라/, /마실 물/, /샤워/] },
  { id: 'family', title: '아이와 바다에 가기 전에', sub: '오키나와 가족 여행', slug: 'blue-cave-snorkeling', asks: [/아이는 몇 살/, /체험다이빙은 몇 살/, /부모님과/, /수영을 못/, /배에만 타/] },
  { id: 'rough', title: '바다가 거친 날에는', sub: '오키나와 날씨와 투어', slug: 'blue-cave-snorkeling', asks: [/비가 오면/, /푸른동굴에 못/, /태풍이/, /날짜를 바꿀/] },
  { id: 'eve', title: '투어 전날 밤에 볼 것', sub: '오키나와 바다 투어', slug: 'blue-cave-dive', asks: [/어디에서 모이/, /술을/, /늦으면/, /주차/, /비행기를/] },
  { id: 'card', title: '오키나와에서 자격증 따기', sub: 'PADI 오픈워터', slug: 'ow-course', asks: [/자격증을 따는/, /오픈워터 자격증/, /일본어를 못/, /장비는 따로/, /비행기를/] },
  { id: 'fish', title: '첫 배낚시라면', sub: '오키나와 선상낚시', slug: 'trial-fishing-4h', air: true, asks: [/낚시를 한 번도/, /낚시 갈 때/, /어떤 물고기/, /물고기는 가져/, /배에 화장실/] },
  { id: 'yacht', title: '요트를 통째로 빌린다면', sub: '오키나와 프라이빗 요트', slug: 'luxury-yacht-cruise', air: true, asks: [/요트에는 몇 명/, /요트 코스/, /프러포즈/] }
];
const MIN_ANSWERS = 3;

export function infoCards(items: FaqItem[], photos: string[]): Card[] {
  const live = liveFaq(items);
  if (!photos.length) return [];
  return TOPICS.flatMap((t, n) => {
    const mine = t.asks.flatMap((re) => live.find((i) => re.test(i.ask)) ?? []);
    if (mine.length < MIN_ANSWERS) return [];
    const air = photos.filter((u) => seedOf(u)?.air);
    const pool = t.air && air.length ? air : photos;
    const at = (k: number) => pool[(n * 2 + k) % pool.length];
    const shots: Shot[] = [{ url: at(0), head: '', line: '' }, ...mine.map((i, k) => ({ url: at(Math.floor((k + 1) / 2)), head: i.ask, line: gist(i.answer) }))];
    return [{
      code: cardCode('info', t.id), kind: 'info' as const, from: t.id, title: t.title, sub: t.sub, shots, slug: t.slug,
      caption: [`${t.title}.`, mine.map((i) => `${i.ask}\n${i.answer}`).join('\n\n').slice(0, 1700), WAY, tags(t.slug, '')].join('\n\n'),
      state: 'draft' as const, on: '', cover: '', sent: {}
    }];
  });
}

// ── 행사 → 카드 ───────────────────────────────────────────────────────

/** 행사 카드 — 초대장처럼 혜택이 가장 크다. 혜택까지만 말하고 할인 금액은 싣지 않는다(투어 상세에서만). */
export function eventCard(e: SeaEvent, photos: string[]): Card | null {
  const cover = e.photo || photos[0];
  if (!cover) return null;
  const names = tourNames(e.tours);
  const who = names.length ? `${names.slice(0, 3).join(', ')}에 오시는 분께` : '이 기간에 오시는 모든 분께';
  const file = (u: string) => u.split('/').at(-1); // 같은 사진이 주소만 다를 수 있다
  const rest = photos.filter((p) => file(p) !== file(cover));
  return {
    code: cardCode('event', e.id), kind: 'event', from: e.id, title: e.benefit, sub: e.title,
    shots: [
      { url: cover, head: '', line: '' },
      { url: rest[0] ?? cover, head: '', line: `${periodText(e.from, e.to)}\n${who}` }
    ],
    slug: e.tours[0] ?? '',
    caption: [`${e.title}. ${e.benefit}.`, `${periodText(e.from, e.to)}, ${who}.`, e.body, '신청하실 때 날짜만 고르시면 행사가 함께 적혀요. 예약은 프로필 링크에 있어요.', tags(e.tours[0] ?? '', '')].filter(Boolean).join('\n\n'),
    state: 'draft', on: '', cover: '', sent: {}
  };
}

// ── 모으기 ────────────────────────────────────────────────────────────

export type Waiting = { postId: string; title: string; date: string; photos: number; ok: number };
/** 지금 올릴 수 있는 초안과, 사진 허락만 표시하면 되는 기록. 이미 올렸거나 건너뛴 것은 뺀다. */
export function draftCards(input: { posts: BlogPost[]; faq: FaqItem[]; events: SeaEvent[]; saved: Card[]; marks: string[]; today: string }): { drafts: Card[]; waiting: Waiting[] } {
  const { posts, faq, events, saved, marks, today } = input;
  const at = new Map(saved.map((c) => [c.code, c]));
  const shown = posts.filter((p) => p.published && (placeAndKind(p).place || placeAndKind(p).kind)).sort((a, b) => b.date.localeCompare(a.date));
  // 여행 정보와 행사에는 얼굴이 없는 사진만 — 손님의 허락은 그날 이야기에 쓰라는 뜻이다
  const plain = shown.flatMap((p) => photosOf({ ...p, snsOk: false }, marks).filter((x) => x.ok).map((x) => x.url)).filter((u) => seedOf(u)?.wide !== false);
  const made = [
    ...events.filter((e) => ['soon', 'live'].includes(eventState(e, today))).map((e) => eventCard(e, plain)),
    ...shown.map((p) => logCard(p, marks)),
    ...infoCards(faq, plain)
  ].filter((c): c is Card => c !== null);
  const drafts = made.map((c) => at.get(c.code) ?? c).filter((c) => c.state === 'draft');
  // 새 행사와 최근 기록 먼저, 그다음은 여행 정보와 지난 기록을 번갈아
  const fresh = (c: Card) => c.kind === 'event' || (c.kind === 'log' && (shown.find((p) => p.id === c.from)?.date ?? '') >= daysBefore(today, 45));
  const [now, rest] = [drafts.filter(fresh), drafts.filter((c) => !fresh(c))];
  const [info, old] = [rest.filter((c) => c.kind === 'info'), rest.filter((c) => c.kind === 'log')];
  const mixed = Array.from({ length: Math.max(info.length, old.length) }, (_, i) => [info[i], old[i]]).flat().filter(Boolean);
  return {
    drafts: [...now, ...mixed],
    waiting: shown.flatMap((p) => {
      const rows = photosOf(p, marks);
      const ok = rows.filter((r) => r.ok).length;
      return rows.length >= MIN_PHOTOS && ok < MIN_PHOTOS && at.get(cardCode('log', p.id))?.state !== 'skip' ? [{ postId: p.id, title: displayTitle(p.title), date: p.date, photos: rows.length, ok }] : [];
    })
  };
}
function daysBefore(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
}

// ── 곳마다 다른 글과 주소 ───────────────────────────────────────────────

/** 이 카드를 보고 들어올 주소 — 어느 곳의 어느 카드인지 꼬리표가 붙는다. */
export function cardUrl(card: Pick<Card, 'kind' | 'from' | 'slug' | 'code'>, place: Place, site: string): string {
  const path = card.kind === 'event' ? `/ko/events/${card.from}` : card.slug ? `/ko/tours/${card.slug}` : '/ko';
  return taggedUrl(`${site}${path}`, place, card.code);
}

/** 그곳에 붙여 넣을 글. 인스타그램 글이 바탕이고, 링크를 걸 수 있는 곳에는 주소가 들어간다. */
export function postText(card: Card, place: Place, site: string): string {
  const url = cardUrl(card, place, site);
  const parts = card.caption.split('\n\n').filter(Boolean);
  const hash = parts.at(-1)?.startsWith('#') ? parts.pop()! : '';
  const body = parts.filter((p) => p !== WAY).map((p) => p.replace(/\s*예약은 프로필 링크에 있어요\.$/, ''));
  if (place === 'instagram') return card.caption;
  if (place === 'tiktok') return [body[0], hash].filter(Boolean).join('\n');
  if (place === 'kakao') return [card.title, body.slice(1, 2).map((p) => clip(p, 180) || p.slice(0, 180)).join(''), url].filter(Boolean).join('\n\n');
  return [...body, `자세한 안내와 예약: ${url}`, hash].filter(Boolean).join('\n\n');
}
/** 네이버 블로그 글 제목 — 검색하는 말(지역·투어)이 들어가게 */
export function naverTitle(card: Card): string {
  const has = /오키나와/.test(card.title + card.sub);
  return [has ? '' : '오키나와', card.title, card.sub].filter(Boolean).join(' ').replace(/\s+/g, ' ');
}

/** 꼬리표 → 이름. 예약 목록이 "인스타그램 “8월 4일, 푸른동굴”"로 읽히게 */
export const tagNames = (cards: Card[], events: SeaEvent[] = []): TagNames =>
  Object.fromEntries([...events.map((e) => [e.id, e.title]), ...cards.map((c) => [c.code, c.title])]);

export const isSent = (c: Card) => PLACES.some((p) => c.sent[p]);
export { eventLine };
