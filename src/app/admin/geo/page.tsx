import Link from 'next/link';
import { listGeoChecks } from '@/lib/geo-store';
import { FAQ_KEY, answerProgress, askGuide, isTracked, liveFaq, missedQuestions, parseFaq, type FaqItem } from '@/lib/faq';
import { monthMatrix, summarizeByMonth, type GeoCheck } from '@/lib/geo-checks';
import { getSiteContentMap } from '@/lib/site-content';
import AdminShell from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

const answerHref = (question: string) => `/admin/geo/answer?q=${encodeURIComponent(question)}`;
const monthName = (month: string) => `${Number(month.slice(5, 7))}월`;

/** 답을 올린 뒤 달라졌는지 한 줄로 */
function progressLine(item: FaqItem, checks: GeoCheck[]): { state: string; tone: string; detail: string } {
  const { state, before, after } = answerProgress(item, checks);
  const was = before ? `올리기 전 ${before.asked}곳 중 ${before.mentioned}곳` : '올리기 전 기록 없음';
  if (state === 'waiting') return { state: '기다리는 중', tone: '', detail: `${was}. 다음에 물어보면 여기서 견줘 드려요` };
  const now = `${monthName(after!.month)} ${after!.asked}곳 중 ${after!.mentioned}곳`;
  return state === 'found'
    ? { state: '나오기 시작', tone: 'good', detail: `${was} → ${now}` }
    : { state: '아직', tone: 'bad', detail: `${was} → ${now}. 답을 더 또렷하게 고쳐 보세요` };
}

/** 빠진 질문 — AI가 우리를 못 찾은 질문 하나가 가장 크고, 올린 답이 달라졌는지가 그 아래로 이어진다. */
export default async function AdminGeoPage() {
  const [geo, map] = await Promise.all([listGeoChecks(), getSiteContentMap([FAQ_KEY])]);
  const items = parseFaq(map[FAQ_KEY]);
  // 직접 적은 질문은 AI에게 묻지 않으니 여기서 견줄 것이 없다(/admin/faq)
  const live = liveFaq(items).filter((i) => isTracked(i.question, geo.checks));
  const drafts = new Set(items.filter((i) => !live.includes(i) && i.answer.trim()).map((i) => i.question));
  const missed = missedQuestions(geo.checks).filter((m) => !live.some((i) => i.question === m.question));
  const [first, ...rest] = missed;
  const latest = summarizeByMonth(geo.checks)[0];
  const asked = latest ? Object.keys(monthMatrix(geo.checks, latest.month)).length : 0;

  return (
    <AdminShell title="빠진 질문">
      {first ? (
        <section className="now">
          <p className="why">
            {monthName(first.month)}에 물었더니 AI {first.asked.length}곳이 우리를 못 찾은 질문
          </p>
          <h2 className="small">“{askGuide(first.question).ask}”</h2>
          {first.rivals.length > 0 && <p className="say">대신 나온 곳: {first.rivals.slice(0, 5).join(', ')}</p>}
          <div className="do">
            <Link href={answerHref(first.question)} className="act">
              {drafts.has(first.question) ? '쓰던 답 이어 쓰기' : '답 쓰기'}
            </Link>
          </div>
        </section>
      ) : (
        <section className="now">
          <p className="why">{geo.checks.length ? '빠진 질문에 모두 답했어요' : '아직 물어본 기록이 없어요'}</p>
          <h2>{geo.checks.length ? '이제 달라지는지 지켜볼 차례예요' : 'AI에게 먼저 물어봐야 빠진 곳을 알아요'}</h2>
          <div className="do">
            <Link href="/admin/geo/check" className="act">
              물어보러 가기
            </Link>
          </div>
        </section>
      )}

      <div className="pair after">
        {rest.length > 0 && (
          <section>
            <h2 className="cap">그다음 빠진 질문</h2>
            <ul className="lines">
              {rest.map((m) => (
                <li key={m.question}>
                  <Link href={answerHref(m.question)}>
                    <b>{askGuide(m.question).ask}</b>
                    <small>{drafts.has(m.question) ? '쓰던 답 있음' : m.asked.length > 1 ? `AI ${m.asked.length}곳` : m.asked[0]}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="max-[860px]:mt-10">
          <h2 className="cap">올린 답, 달라졌을까요?</h2>
          <ul className="lines">
            {live.map((i) => {
              const p = progressLine(i, geo.checks);
              return (
                <li key={i.question}>
                  <Link href={answerHref(i.question)}>
                    <span>
                      <b>{i.ask}</b>
                      <small className="block">{p.detail}</small>
                    </span>
                    <small className={`font-extrabold ${p.tone}`}>{p.state}</small>
                  </Link>
                </li>
              );
            })}
            {!live.length && (
              <li>
                <p className="row">답을 올리면, 다음 달 물어봤을 때 나오는지 여기서 이어서 보여 드려요.</p>
              </li>
            )}
          </ul>
        </section>
      </div>

      {latest && (
        <p className="tally">
          {monthName(latest.month)} 기록: 질문 <b>{asked}</b>개를 모두 <b>{latest.total.checks}</b>번 물어 이름이 나온 것 <b>{latest.total.mentioned}</b>번, 출처로 나온 것{' '}
          <b>{latest.total.cited}</b>번, 추천한 것 <b>{latest.total.recommended}</b>번.{' '}
          <Link href="/admin/geo/check#months" className="inline-block py-2.5 underline underline-offset-4">
            달마다 보기
          </Link>
        </p>
      )}
    </AdminShell>
  );
}
