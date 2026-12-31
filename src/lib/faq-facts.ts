import 'server-only';

import ko from '../../messages/ko.json';
import { parseAbout, resolveAbout } from './about';
import { askGuide, type AskGuide } from './faq';
import { starterOf } from './faq-starters';
import { HOME_CONTENT_KEYS } from './home-content';
import { siteFacts, type SiteFact } from './site-facts';
import { CONTENT_KEYS, getSiteContentMap } from './site-content';
import { TOUR_CATALOG, getTourCatalogEntry, resolveTourDetail } from './tour';
import { parseTourNotices } from './tour-notices';

/** 이 물음에 쓸 사실을 저장된 투어 상세와 소개에서 읽는다. */
export async function readSiteFacts(guide: AskGuide): Promise<SiteFact[]> {
  const map = await getSiteContentMap([...guide.tours.map(CONTENT_KEYS.tour), CONTENT_KEYS.about]);
  const tours = guide.tours.map((slug) => ({ slug, detail: resolveTourDetail(slug, map[CONTENT_KEYS.tour(slug)] ?? null) }));
  const found = siteFacts(guide, tours, resolveAbout(parseAbout(map[CONTENT_KEYS.about])));
  // 미리 써 둔 답의 근거가 있으면 그것부터
  const starter = starterOf(guide.question);
  const own = [
    ...(starter?.told ?? []).map((text) => ({ text, from: '직접 알려 준 것', look: null })),
    ...(starter?.basis ?? []).filter((text) => text.length > 8).map((text) => ({ text: text.replace(/^[*!\-\s]+/, ''), from: '사이트에 적힌 문장', look: null }))
  ];
  return [...own, ...found.filter((f) => !own.some((o) => o.text.replace(/\W/g, '') === f.text.replace(/\W/g, '')))];
}

/** 이 투어들에 놓을 물음의 안내와 사실, 그리고 사실 검사의 근거 — 줄마다 어느 투어의 것인지 붙인다. */
export async function readGround(question: string, tours?: string[]) {
  const guide: AskGuide = { ...askGuide(question), ...(tours ? { tours } : {}) };
  const facts = await readSiteFacts(guide);
  const names = guide.tours.map((slug) => getTourCatalogEntry(slug)?.name);
  const ground = ['오키니티', ...facts.map((f) => (names.includes(f.from) ? `[${f.from}] ${f.text}` : f.text))].join('\n');
  return { guide, facts, ground };
}

const strings = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];

/** 지금 손님에게 보이는 글 전부 — 미리 써 둔 답의 근거가 아직 사이트에 있는지 볼 때 쓴다. */
export async function readSiteText(): Promise<string> {
  const map = await getSiteContentMap([
    ...TOUR_CATALOG.map((t) => CONTENT_KEYS.tour(t.slug)),
    CONTENT_KEYS.about,
    CONTENT_KEYS.notice,
    HOME_CONTENT_KEYS.tourCopy,
    CONTENT_KEYS.tourNotices,
    CONTENT_KEYS.fishingClasses
  ]);
  return strings([map, ko.medical, parseTourNotices(map[CONTENT_KEYS.tourNotices], 'ko')]).join('\n');
}
