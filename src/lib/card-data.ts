import 'server-only';
import { addDays } from './admin-dashboard';
import { displayTitle, parseBlogItems } from './blog';
import { CARDS_KEY, MARKS_KEY, cardCode, draftCards, parseCards, parseMarks, photosOf, tagNames, type Card } from './cards';
import { EVENTS_KEY, parseEvents } from './events';
import { FAQ_KEY, parseFaq } from './faq';
import { getInquiryStore } from './inquiries';
import { splitMedical } from './inquiries/types';
import { CONTENT_KEYS, getSiteContentMap } from './site-content';
import { splitSource, tagOf, type TagNames } from './traffic-source';
import { jstDateKey } from './visit-key';
import { getSourceStats } from './visits';

/** 카드·행사·기록을 한 번에 읽어 초안까지 만든다 */
export async function readCards() {
  const today = jstDateKey();
  const map = await getSiteContentMap([CARDS_KEY, MARKS_KEY, EVENTS_KEY, FAQ_KEY, CONTENT_KEYS.blog]);
  const posts = parseBlogItems(map[CONTENT_KEYS.blog]?.items);
  const saved = parseCards(map[CARDS_KEY]);
  const events = parseEvents(map[EVENTS_KEY]);
  const marks = parseMarks(map[MARKS_KEY]);
  const faq = parseFaq(map[FAQ_KEY]);
  return { today, posts, saved, events, marks, faq, ...draftCards({ posts, faq, events, saved, marks, today }) };
}
export type CardData = Awaited<ReturnType<typeof readCards>>;

/** 이 카드의 사실이 나온 글과, 아직 안 쓴 사진 */
export function groundOf(card: Card, d: Pick<CardData, 'posts' | 'faq' | 'events' | 'marks'>): { source: string; spare: string[] } {
  if (card.kind === 'log') {
    const post = d.posts.find((p) => p.id === card.from);
    return {
      source: post ? [displayTitle(post.title), ...post.blocks.flatMap((b) => (b.type === 'text' ? [b.value] : []))].join('\n') : '',
      spare: post ? photosOf(post, d.marks).filter((p) => p.ok).map((p) => p.url) : []
    };
  }
  if (card.kind === 'info') return { source: d.faq.filter((i) => i.published).map((i) => `${i.ask}\n${i.answer}`).join('\n'), spare: [] };
  const e = d.events.find((x) => x.id === card.from);
  return { source: e ? `${e.title}\n${e.benefit}\n${e.body}` : '', spare: [...new Set(d.posts.filter((p) => p.published).flatMap((p) => photosOf({ ...p, snsOk: false }, d.marks).filter((x) => x.ok).map((x) => x.url)))].slice(0, 24) };
}
/** 사진 허락을 기다리는 기록을 가리키는 코드 */
export const waitingCode = (postId: string) => cardCode('log', postId);

type Asks = Record<string, { name: string; on: string }[]>;
/** 게시물·행사마다 데려온 손님 — 최근 90일의 방문과 예약. booked: 그 행사로 신청한 예약 */
export async function broughtBy(): Promise<{ visits: Record<string, number>; asks: Asks; booked: Asks }> {
  const today = jstDateKey();
  const [stats, inquiries] = await Promise.all([getSourceStats(addDays(today, -89), today), getInquiryStore().then((s) => s.list())]);
  const visits: Record<string, number> = {};
  for (const r of stats.rows) {
    const { tag } = splitSource(r.source);
    if (tag) visits[tag] = (visits[tag] ?? 0) + r.count;
  }
  const asks: Asks = {};
  const booked: Asks = {};
  for (const q of inquiries) {
    const tag = tagOf(q);
    if (tag) (asks[tag] ??= []).push({ name: q.name, on: q.createdAt.slice(0, 10) });
    const { eventId } = splitMedical(q.message);
    if (eventId) (booked[eventId] ??= []).push({ name: q.name, on: q.createdAt.slice(0, 10) });
  }
  return { visits, asks, booked };
}

/** 예약 목록이 게시물 이름까지 말하게 */
export async function readTagNames(): Promise<TagNames> {
  const map = await getSiteContentMap([CARDS_KEY, EVENTS_KEY]);
  return tagNames(parseCards(map[CARDS_KEY]), parseEvents(map[EVENTS_KEY]));
}
