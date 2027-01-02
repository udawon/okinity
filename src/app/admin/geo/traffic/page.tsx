import { getInquiryStore } from '@/lib/inquiries';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import { jstDateKey } from '@/lib/visit-key';
import { addDays } from '@/lib/admin-dashboard';
import { getSourceStats } from '@/lib/visits';
import { listCrawlerRows } from '@/lib/geo-store';
import { answerBots, lastReads, summarizeCrawlers, type AnswerBot } from '@/lib/crawlers';
import { parseBlogItems, displayTitle, publishedSorted } from '@/lib/blog';
import { FAQ_KEY, liveFaq, parseFaq } from '@/lib/faq';
import { practiceMode } from '@/lib/practice-mode';
import { CONTENT_KEYS, getSiteContentMap } from '@/lib/site-content';
import { TOUR_CATALOG, isTourPublished, resolveTourDetail } from '@/lib/tour';
import { bySite, isAiSource, sourceLabel, sourceSummary, summarizeInquirySources } from '@/lib/traffic-source';
import AdminShell from '@/components/admin/AdminShell';
import GeoSetup from '@/components/admin/GeoSetup';

export const dynamic = 'force-dynamic';

/** 어떤 봇이 무엇을 위해 오는지 */
const BOT_NOTES: Record<string, string> = {
  'OAI-SearchBot': 'ChatGPT 검색 답변용',
  'ChatGPT-User': 'ChatGPT 사용자가 대화 중 열어 봄',
  GPTBot: 'OpenAI 학습용',
  'Claude-SearchBot': 'Claude 검색 답변용',
  'Claude-User': 'Claude 사용자가 대화 중 열어 봄',
  ClaudeBot: 'Anthropic 학습용',
  PerplexityBot: 'Perplexity 검색 답변용',
  'Perplexity-User': 'Perplexity 사용자가 열어 봄',
  Googlebot: '구글 검색·AI 개요',
  'Yeti(네이버)': '네이버 검색·AI 브리핑',
  Bingbot: 'Bing·Copilot 검색'
};

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '');
const day = (key: string) => `${Number(key.slice(5, 7))}월 ${Number(key.slice(8, 10))}일`;

/** 네 AI의 검색 로봇이 지금도 오는지 — 말과 색 */
const BOT_STATE: Record<AnswerBot['state'], { word: string; tone: string }> = {
  ok: { word: '오고 있어요', tone: 'good' },
  stopped: { word: '끊겼어요', tone: 'bad' },
  rare: { word: '드물어요', tone: 'bad' },
  never: { word: '안 와요', tone: 'bad' }
};
function botLine(b: AnswerBot): string {
  if (b.state === 'never') return '최근 90일 동안 온 적이 없어요';
  if (b.state === 'stopped') return `${day(b.lastDay)}에 다녀간 뒤 ${b.gap}일째 안 왔어요`;
  return `최근 30일 가운데 ${b.days}일 왔고, 마지막은 ${day(b.lastDay)}이에요`;
}

/** 읽어 갔는지 볼 한국어 화면들 — 손님에게 열려 있는 것만 */
async function readablePages(): Promise<{ title: string; note?: string; path: string }[]> {
  const map = await getSiteContentMap([...TOUR_CATALOG.map((t) => CONTENT_KEYS.tour(t.slug)), CONTENT_KEYS.blog, FAQ_KEY]);
  const known = Object.keys(map).length > 0;
  return [
    { title: '홈', path: '/ko' },
    { title: '소개', path: '/ko/about' },
    // 연습판에서 올린 답은 본 사이트에 없으니 읽힐 수 없다
    ...(!practiceMode() && liveFaq(parseFaq(map[FAQ_KEY])).length ? [{ title: '자주 묻는 질문', path: '/ko/faq' }] : []),
    ...TOUR_CATALOG.filter((t) => !known || isTourPublished(resolveTourDetail(t.slug, map[CONTENT_KEYS.tour(t.slug)] ?? null))).map((t) => ({ title: t.name, path: `/ko/tours/${t.slug}` })),
    ...publishedSorted(parseBlogItems(map[CONTENT_KEYS.blog]?.items)).map((p) => ({ title: displayTitle(p.title), note: `블로그 · ${day(p.date)}`, path: `/ko/blog/${p.id}` }))
  ];
}
const FIRST_PAGES = 8;

/** AI에서 온 손님 — 누가 AI를 거쳐 문의했는지가 먼저, 방문과 크롤러는 그 아래. */
export default async function AdminGeoTrafficPage() {
  const enabled = isSupabaseEnabled();
  const today = jstDateKey();
  const from30 = addDays(today, -29);
  const from90 = addDays(today, -89);
  const since90 = new Date(`${from90}T00:00:00+09:00`).toISOString();
  const [sources, crawlers, inquiries, pages] = await Promise.all([
    getSourceStats(from30, today),
    listCrawlerRows(from90, today),
    enabled ? getInquiryStore().then((s) => s.list()) : Promise.resolve([]),
    readablePages()
  ]);
  const inq = summarizeInquirySources(inquiries.filter((i) => i.createdAt >= since90));
  const bots = summarizeCrawlers(crawlers.rows.filter((r) => r.day >= from30));
  const answers = answerBots(crawlers.rows, today);
  // 덜 읽힌 글이 위로 — 같으면 화면 차례(홈·투어·최근 글)
  const reads = pages.map((p) => ({ ...p, by: lastReads(crawlers.rows, [p.path]) })).sort((a, b) => Object.keys(a.by).length - Object.keys(b.by).length);
  const aiVisits = sources.rows.filter((r) => isAiSource(r.source)).reduce((n, r) => n + r.count, 0);
  const sites = bySite(sources.rows);
  const max = Math.max(1, ...sites.map((r) => r.count));

  return (
    <AdminShell title="AI에서 온 손님">
      {enabled && (!sources.ready || !crawlers.ready) && <GeoSetup />}

      <section className="now">
        <p className="why">최근 90일</p>
        <h2 className="small">{inq.ai.length ? `AI를 거쳐 문의한 손님 ${inq.ai.length}명` : 'AI를 거친 문의는 아직 없어요'}</h2>
        <p className="say">
          유입이 기록된 문의 {inq.tracked}건 가운데예요. 최근 30일에 AI에서 온 방문자는 {aiVisits}명
          {sources.total ? ` (${sources.total}명 중 ${pct(aiVisits, sources.total)})` : ''}이에요.
        </p>
      </section>
      {inq.ai.length > 0 && (
        <ul className="lines">
          {inq.ai.map((i) => (
            <li key={i.id}>
              <p className="row">
                <span>
                  <b>{i.name}</b>
                  <small className="block">
                    {day(i.createdAt)} · {i.product ?? '상품 미선택'}
                  </small>
                </span>
                <small>{sourceSummary(i)}</small>
              </p>
            </li>
          ))}
        </ul>
      )}
      {inq.byFirst.length > 0 && (
        <p className="note mt-3">처음 들어온 곳: {inq.byFirst.map((r) => `${sourceLabel(r.source)} ${r.count}`).join(' · ')}</p>
      )}

      <section className="after">
        <h2 className="q">
          어디서 왔나요 <small>최근 30일, 하루 한 명으로 센 첫 유입처</small>
        </h2>
        {sites.length ? (
          <ul className="bars">
            {sites.map((r) => (
              <li key={r.source} data-ai={isAiSource(r.source) || undefined}>
                <span>
                  {sourceLabel(r.source)}
                  {isAiSource(r.source) && <b> AI</b>}
                </span>
                <i style={{ transform: `scaleX(${r.count / max})` }} />
                <b>{r.count}</b>
                <small>{pct(r.count, sources.total)}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="note mt-3">아직 기록이 없어요.</p>
        )}
        {sources.untracked > 0 && <p className="note mt-3">유입을 기록하기 전의 방문 {sources.untracked}명은 비율에서 뺐어요.</p>}
        {sources.robots > 0 && <p className="note mt-3">손님이 아닌 자동 프로그램으로 보이는 방문 {sources.robots}건은 뺐어요.</p>}
      </section>

      <section id="reads" className="after scroll-mt-24">
        <h2 className="q">AI가 우리 글을 읽으러 오나요?</h2>
        <p className="note mt-1">AI마다 글을 찾아 두는 검색 로봇이 따로 있어요. 그 로봇이 읽어 가야 답에 나올 수 있어요.</p>
        <ul className="lines">
          {answers.map((b) => (
            <li key={b.ai}>
              <p className="row">
                <span>
                  <b>{b.ai}</b>
                  <small className="block">{botLine(b)}</small>
                </span>
                <small className={`font-extrabold ${BOT_STATE[b.state].tone}`}>{BOT_STATE[b.state].word}</small>
              </p>
            </li>
          ))}
        </ul>
        {answers.some((b) => b.ai.startsWith('네이버') && b.state !== 'ok') && (
          <p className="note mt-3">
            네이버는 사이트를 직접 등록할 수 있어요.{' '}
            <a href="https://searchadvisor.naver.com" target="_blank" rel="noreferrer" className="inline-block py-2 underline underline-offset-4">
              네이버 서치어드바이저 열기
            </a>
          </p>
        )}
      </section>

      <section className="after">
        <h2 className="q">
          글마다 읽어 간 날 <small>최근 90일, 덜 읽힌 글부터</small>
        </h2>
        <ReadTable rows={reads.slice(0, FIRST_PAGES)} />
        {reads.length > FIRST_PAGES && (
          <details className="more-help mt-2">
            <summary>나머지 {reads.length - FIRST_PAGES}개 보기</summary>
            <ReadTable rows={reads.slice(FIRST_PAGES)} />
          </details>
        )}
        <details className="more-help mt-4">
          <summary>다녀간 로봇 모두 보기</summary>
          <p className="note">최근 30일, 같은 날 같은 주소는 한 번으로 세요.</p>
          {bots.length ? (
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>봇</th>
                    <th>무엇에 쓰나</th>
                    <th>다녀간 날</th>
                    <th>방문</th>
                    <th>마지막</th>
                    <th>많이 본 주소</th>
                  </tr>
                </thead>
                <tbody>
                  {bots.map((b) => (
                    <tr key={b.bot}>
                      <th>
                        {b.bot}
                        {b.kind === 'ai' && <span className="good"> AI</span>}
                      </th>
                      <td>{BOT_NOTES[b.bot] ?? ''}</td>
                      <td>{b.days}일</td>
                      <td>{b.hits}</td>
                      <td>{day(b.lastDay)}</td>
                      <td>
                        <small>{b.topPaths.slice(0, 3).join(', ')}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="note mt-3">아직 기록이 없어요.</p>
          )}
        </details>
      </section>
    </AdminShell>
  );
}

function ReadTable({ rows }: { rows: { title: string; note?: string; path: string; by: Record<string, string> }[] }) {
  const ais = [
    ['ChatGPT', 'ChatGPT'],
    ['구글 AI 개요', '구글'],
    ['네이버 AI 브리핑', '네이버'],
    ['Claude', 'Claude']
  ];
  const short = (key: string) => `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;
  return (
    <div className="tbl reads">
      <table>
        <thead>
          <tr>
            <th>글</th>
            {ais.map(([ai, name]) => (
              <th key={ai}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.path}>
              <th>
                {r.title}
                {r.note && <small className="block font-normal">{r.note}</small>}
              </th>
              {ais.map(([ai]) => (
                <td key={ai}>{r.by[ai] ? short(r.by[ai]) : <small>아직</small>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
