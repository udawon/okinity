import Link from 'next/link';
import { FAQ_KEY, liveFaq, parseFaq, toursOf } from '@/lib/faq';
import { readSiteText } from '@/lib/faq-facts';
import { staleBasis, starterOf, unreadStarters } from '@/lib/faq-starters';
import { getSiteContentMap } from '@/lib/site-content';
import AdminShell from '@/components/admin/AdminShell';
import FaqDeck from '@/components/admin/FaqDeck';
import { tourLine } from '@/lib/tour-line';

export const dynamic = 'force-dynamic';

const answerHref = (question: string) => `/admin/faq/answer?q=${encodeURIComponent(question)}`;

/** 자주 묻는 질문 — 미리 써 둔 답을 하나씩 읽고 올린다. 새로 받은 질문은 바로 아래에서 적는다. */
export default async function AdminFaqPage() {
  const [map, site] = await Promise.all([getSiteContentMap([FAQ_KEY]), readSiteText()]);
  const items = parseFaq(map[FAQ_KEY]);
  const live = liveFaq(items);
  const drafts = items.filter((i) => !live.includes(i));
  const cards = unreadStarters(items).map((s) => ({
    question: s.question,
    ask: s.ask,
    answer: s.answer,
    place: tourLine(s.tours),
    told: s.told ?? [],
    basis: s.basis,
    stale: staleBasis(s, site).length > 0
  }));
  // 올린 뒤에 투어 글이 바뀐 것부터 — 답이 이제 틀렸을 수 있다
  const posted = live
    .map((i) => ({ ...i, stale: Boolean(starterOf(i.question) && staleBasis(starterOf(i.question)!, site).length) }))
    .sort((a, b) => Number(b.stale) - Number(a.stale));

  return (
    <AdminShell title="자주 묻는 질문">
      <FaqDeck cards={cards} posted={live.length} />

      <div className="pair after">
        <section>
          <form action="/admin/faq/answer">
            <label className="q" htmlFor="ask">
              손님이 새로 물은 것이 있나요?
            </label>
            <input id="ask" name="q" className="box" required maxLength={120} placeholder="예: 액션캠을 가져가도 되나요?" autoComplete="off" />
            <button type="submit" className="act2 mt-4">
              답 쓰러 가기
            </button>
          </form>
          {drafts.length > 0 && (
            <>
              <h2 className="cap mt-10">아직 안 올린 답</h2>
              <ul className="lines">
                {drafts.map((i) => (
                  <li key={i.question}>
                    <Link href={answerHref(i.question)}>
                      <b>{i.ask}</b>
                      <small>이어 쓰기</small>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section className="max-[860px]:mt-10">
          <h2 className="cap">손님에게 보이는 질문 {posted.length > 0 && posted.length}</h2>
          <ul className="lines">
            {posted.map((i) => (
              <li key={i.question}>
                <Link href={answerHref(i.question)}>
                  <span>
                    <b>{i.ask}</b>
                    <small className="block">{i.stale ? <i>투어 글이 바뀌었어요. 답이 아직 맞는지 봐 주세요</i> : tourLine(toursOf(i))}</small>
                  </span>
                  <small>고치기</small>
                </Link>
              </li>
            ))}
            {!posted.length && (
              <li>
                <p className="row">올린 답은 자주 묻는 질문 화면과, 고른 투어의 카카오톡 단추 바로 위에 보여요.</p>
              </li>
            )}
          </ul>
        </section>
      </div>
    </AdminShell>
  );
}
