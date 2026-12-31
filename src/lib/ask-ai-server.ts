import 'server-only';

import { parseAbout, resolveAbout } from './about';
import { askRequest, groundLines, isDated, maskPrivate, readAnswer, type GroundLine } from './ask-ai';
import { FAQ_KEY, liveFaq, parseFaq, toursOf } from './faq';
import { parseNoticeItems } from './notice';
import { CONTENT_KEYS, getSiteContentMap } from './site-content';
import { TOUR_CATALOG, getTourCatalogEntry, parseFishingClasses, resolveTourDetail, tourHasClasses } from './tour';
import { parseTourNotices } from './tour-notices';
import { parseTourTimes } from './tour-times';

/** 폰을 들고 기다릴 수 있는 만큼. 넘으면 "아직 몰라요"로 */
const WAIT_MS = 14_000;

/** 열쇠가 없는 곳(시안에 등록하기 전)에서는 올려 둔 답만 찾는다. */
export const askAiReady = (): boolean => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

/** 지금 손님에게 보이는 글에서 AI가 읽을 줄을 모은다. */
async function readLines(): Promise<GroundLine[]> {
  const map = await getSiteContentMap([
    ...TOUR_CATALOG.map((t) => CONTENT_KEYS.tour(t.slug)),
    CONTENT_KEYS.tourTimes,
    CONTENT_KEYS.about,
    CONTENT_KEYS.notice,
    CONTENT_KEYS.tourNotices,
    CONTENT_KEYS.fishingClasses,
    FAQ_KEY
  ]);
  const times = parseTourTimes(map[CONTENT_KEYS.tourTimes]);
  const about = resolveAbout(parseAbout(map[CONTENT_KEYS.about]));
  const notice = parseTourNotices(map[CONTENT_KEYS.tourNotices], 'ko');
  const boats = parseFishingClasses(map[CONTENT_KEYS.fishingClasses]);
  const fishing = TOUR_CATALOG.map((t) => t.slug).filter(tourHasClasses);
  const news = parseNoticeItems((map[CONTENT_KEYS.notice] as { items?: unknown } | null)?.items);

  return groundLines({
    tours: TOUR_CATALOG.map(({ slug }) => ({ slug, times: times[slug] ?? [], detail: resolveTourDetail(slug, map[CONTENT_KEYS.tour(slug)] ?? null) })),
    notes: [
      ...[about.intro, about.body, ...about.strengths.map((s) => `${s.title}: ${s.desc}`), about.instructorRole, about.instructorCerts, about.instructorBody],
      ...news.filter((n) => n.published && !isDated(`${n.title}\n${n.body}`)).map((n) => n.body),
      notice.refund.body,
      notice.safety.body
    ]
      .map((text): { text: string; tours?: string[]; label?: string } => ({ text }))
      .concat([
        { text: boats.middle.description, label: '미들 클래스 배', tours: fishing },
        { text: boats.luxury.description, label: '럭셔리 클래스 배', tours: fishing }
      ]),
    faq: liveFaq(parseFaq(map[FAQ_KEY])).map((i) => ({ ask: i.ask, answer: i.answer, tours: toursOf(i) }))
  });
}

/** 사이트 글로 확인된 답. 모르거나, 확인되지 않거나, 부르지 못하면 null. 물은 말은 어디에도 남기지 않는다. */
export async function askAi(q: { question: string; tour?: string; before: string[] }): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;
  const question = maskPrivate(q.question);
  const tour = q.tour ? getTourCatalogEntry(q.tour)?.name : undefined;
  try {
    const lines = await readLines();
    const res = await fetch(`${process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(askRequest({ question, tour, before: q.before.map(maskPrivate) }, lines)),
      signal: AbortSignal.timeout(WAIT_MS)
    });
    if (!res.ok) {
      console.warn(`[ask] AI 응답 ${res.status}`);
      return null;
    }
    return readAnswer(await res.json(), lines, question, tour);
  } catch (e) {
    console.warn(`[ask] AI를 부르지 못함: ${e instanceof Error ? e.name : 'error'}`);
    return null;
  }
}
