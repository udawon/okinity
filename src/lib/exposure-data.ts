import 'server-only';
import { addDays } from './admin-dashboard';
import { EXPOSURE_KEY, afterOf, exposureTasks, parseDone, withPast, type Done } from './exposure';
import { FAQ_KEY, parseFaq } from './faq';
import { listCrawlerRows, listGeoChecks } from './geo-store';
import { readSearch } from './search-data';
import { getSiteContentMap } from './site-content';
import { jstDateKey } from './visit-key';
import { getSourceStats } from './visits';

/** 노출에 관한 것을 한 번에 — 지금 할 일과, 한 일이 어떻게 됐는지 */
export async function readExposure() {
  const today = jstDateKey();
  const [search, crawlers, geo, map, stats] = await Promise.all([
    readSearch(today),
    listCrawlerRows(addDays(today, -89), today),
    listGeoChecks(),
    getSiteContentMap([FAQ_KEY, EXPOSURE_KEY]),
    getSourceStats(addDays(today, -29), today)
  ]);
  const faq = parseFaq(map[FAQ_KEY]);
  const done = withPast(parseDone(map[EXPOSURE_KEY]));
  const tasks = exposureTasks({ today, search: search.data, crawlers: crawlers.rows, faq, checks: geo.checks, done, sources: stats.rows.map((r) => r.source) });
  const after = (d: Done) => afterOf(d, { today, search: search.data, crawlers: crawlers.rows, sources: stats.rows });
  return { today, search, tasks, faq, checks: geo.checks, done: done.map((d) => ({ done: d, after: after(d) })).sort((a, b) => b.done.on.localeCompare(a.done.on)) };
}
export type ExposureView = Awaited<ReturnType<typeof readExposure>>;
