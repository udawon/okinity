import { getInquiryStore } from '@/lib/inquiries';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import { jstDateKey } from '@/lib/visit-key';
import { addDays } from '@/lib/admin-dashboard';
import { getSourceStats } from '@/lib/visits';
import { listCrawlerRows } from '@/lib/geo-store';
import { summarizeCrawlers } from '@/lib/crawlers';
import { isAiSource, sourceLabel, sourceSummary, summarizeInquirySources } from '@/lib/traffic-source';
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

/** AI에서 온 손님 — 누가 AI를 거쳐 문의했는지가 먼저, 방문과 크롤러는 그 아래. */
export default async function AdminGeoTrafficPage() {
  const enabled = isSupabaseEnabled();
  const today = jstDateKey();
  const from30 = addDays(today, -29);
  const since90 = new Date(`${addDays(today, -89)}T00:00:00+09:00`).toISOString();
  const [sources, crawlers, inquiries] = await Promise.all([
    getSourceStats(from30, today),
    listCrawlerRows(from30, today),
    enabled ? getInquiryStore().then((s) => s.list()) : Promise.resolve([])
  ]);
  const inq = summarizeInquirySources(inquiries.filter((i) => i.createdAt >= since90));
  const bots = summarizeCrawlers(crawlers.rows);
  const aiVisits = sources.rows.filter((r) => isAiSource(r.source)).reduce((n, r) => n + r.count, 0);
  const max = Math.max(1, ...sources.rows.map((r) => r.count));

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
        {sources.rows.length ? (
          <ul className="bars">
            {sources.rows.map((r) => (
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
      </section>

      <section className="after">
        <h2 className="q">
          AI가 우리 글을 읽어 갔나요 <small>최근 30일, 같은 날 같은 주소는 한 번</small>
        </h2>
        <p className="note mt-1">검색 답변용 봇이 꾸준히 와야 AI 답변에 나올 수 있어요.</p>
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
      </section>
    </AdminShell>
  );
}
