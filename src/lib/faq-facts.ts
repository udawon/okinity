import 'server-only';

import { parseAbout, resolveAbout } from './about';
import type { AskGuide } from './faq';
import { siteFacts, type SiteFact } from './site-facts';
import { CONTENT_KEYS, getSiteContentMap } from './site-content';
import { resolveTourDetail } from './tour';

/** 이 물음에 쓸 사실을 저장된 투어 상세와 소개에서 읽는다. */
export async function readSiteFacts(guide: AskGuide): Promise<SiteFact[]> {
  const map = await getSiteContentMap([...guide.tours.map(CONTENT_KEYS.tour), CONTENT_KEYS.about]);
  const tours = guide.tours.map((slug) => ({ slug, detail: resolveTourDetail(slug, map[CONTENT_KEYS.tour(slug)] ?? null) }));
  return siteFacts(guide, tours, resolveAbout(parseAbout(map[CONTENT_KEYS.about])));
}
