import Link from 'next/link';
import { broughtBy, readCards } from '@/lib/card-data';
import { eventState, periodText } from '@/lib/events';
import { ZERO } from '@/lib/exposure';
import { readExposure } from '@/lib/exposure-data';
import { liveFaq } from '@/lib/faq';
import AdminShell from '@/components/admin/AdminShell';
import CardCover from '@/components/admin/marketing/CardCover';
import NextMove from '@/components/admin/marketing/NextMove';
import { doneName, wordsOf } from '@/components/admin/marketing/exposure-words';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // 서치콘솔에서 화면마다 등록 여부를 읽는다(여섯 시간에 한 번)

const n = (v: number) => v.toLocaleString('ko-KR');

/** 마케팅 첫 화면 — 노출을 올리려고 지금 할 일 하나가 가장 크고, 한 일이 나아졌는지가 이어진다. 카드와 행사는 그다음. */
export default async function AdminMarketingPage() {
  const [x, cards, brought] = await Promise.all([readExposure(), readCards(), broughtBy()]);
  const s = x.search.data;
  const numbers = (path: string) => (s ? (s.pages.find((p) => p.name === path)?.now ?? ZERO) : null);
  const moves = x.tasks.map((t) => ({ id: t.id, ...wordsOf(t, x.today, numbers) }));
  const [first, ...rest] = moves;
  const [card, ...more] = cards.drafts;
  const now = cards.events.filter((e) => ['live', 'soon'].includes(eventState(e, x.today)));
  const asks = Object.values(brought.asks).reduce((k, a) => k + a.length, 0);
  // 한꺼번에 알린 화면들은 한 줄로 모은다
  const lists = x.done.filter((d) => d.done.kind === 'list');
  const others = x.done.filter((d) => d.done.kind !== 'list');
  const read = lists.filter((d) => d.after.tone === 'good');

  return (
    <AdminShell title="마케팅" tall>
      {first ? (
        <NextMove key={first.id} move={first} />
      ) : (
        <section className="now">
          <p className="why">급한 일은 없어요</p>
          <h2 className="small">이제 달라지는지 지켜볼 차례예요</h2>
        </section>
      )}

      <div className="quick">
        <Link href="/admin/marketing/events" className="act2 quiet">
          {now.length ? '행사 보기' : '행사 올리기'}
        </Link>
        <Link href="/admin/marketing/cards" className="act2 quiet">
          올릴 카드 {cards.drafts.length}벌
        </Link>
      </div>

      <div className="pair after">
        <section>
          <h2 className="cap">하고 나서</h2>
          <ul className="lines">
            {s && (
              <li>
                <Link href="/admin/marketing/search">
                  <span>
                    <b>구글 검색에 {n(s.now.impressions)}번 나오고 {n(s.now.clicks)}번 눌렸어요</b>
                    <small className="block">
                      최근 28일. 그전 28일은 {n(s.before.impressions)}번, {n(s.before.clicks)}번{s.pretend && ' · 연습용 숫자'}
                    </small>
                  </span>
                  <small>자세히</small>
                </Link>
              </li>
            )}
            {!s && (
              <li>
                <Link href="/admin/marketing/connect">
                  <span>
                    <b>{x.search.linked ? '구글 숫자를 못 읽었어요' : '구글 숫자는 아직 몰라요'}</b>
                    <small className="block">{x.search.error ?? '서치콘솔을 연결하면 검색에 몇 번 나왔는지 여기에 이어져요'}</small>
                  </span>
                  <small>연결하기</small>
                </Link>
              </li>
            )}
            {lists.length > 0 && (
              <li>
                <Link href="/admin/marketing/search#listed">
                  <span>
                    <b>구글에 알린 화면 {lists.length}개</b>
                    <small className="block">{read.length ? `그 뒤 ${read.length}개를 구글이 읽어 갔어요` : '아직 다시 읽어 가지 않았어요. 며칠에서 두 주 걸려요'}</small>
                  </span>
                  <small className={`font-extrabold ${read.length ? 'good' : ''}`}>{read.length}/{lists.length}</small>
                </Link>
              </li>
            )}
            <li>
              <Link href="/admin/geo">
                <span>
                  <b>손님에게 보이는 답 {liveFaq(x.faq).length}개</b>
                  <small className="block">올린 답을 AI가 읽어 갔는지, 답에 나오기 시작했는지</small>
                </span>
                <small>보기</small>
              </Link>
            </li>
            {others.slice(0, 4).map(({ done, after }) => (
              <li key={done.id}>
                <div className="row">
                  <span>
                    <b>{doneName(done)}</b>
                    <small className="block">{after.detail}</small>
                  </span>
                  <small className={`font-extrabold ${after.tone}`}>{after.state}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="max-[860px]:mt-10">
          <h2 className="cap">노출을 올리는 다음 일</h2>
          <ul className="lines">
            {rest.slice(0, 5).map((m) => (
              <li key={m.id}>
                {m.go.out ? (
                  <div className="row">
                    <b>{m.line}</b>
                    <small>{m.hint}</small>
                  </div>
                ) : (
                  <Link href={m.go.href}>
                    <b>{m.line}</b>
                    <small>{m.hint}</small>
                  </Link>
                )}
              </li>
            ))}
            {!rest.length && (
              <li>
                <p className="row">더 급한 일은 없어요.</p>
              </li>
            )}
          </ul>
        </section>
      </div>

      <section className="after post">
        {card && (
          <Link href="/admin/marketing/cards" className="post-cover" aria-hidden tabIndex={-1}>
            <CardCover card={card} fresh={!cards.saved.some((c) => c.code === card.code)} />
          </Link>
        )}
        <div>
          <h2 className="q">{card ? `올릴 카드가 ${more.length + 1}벌 있어요` : '올릴 카드가 없어요'}</h2>
          <p className="note mt-2">
            {card ? `${card.title}. 넘겨 보고 승인만 하면 돼요.` : '투어 기록을 남기면 카드 초안이 저절로 생겨요.'}
            {asks > 0 && ` 지금까지 카드와 행사를 보고 온 문의는 ${asks}건이에요.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={card ? '/admin/marketing/cards' : '/admin/log'} className="act2">
              {card ? '보고 승인하기' : '투어 기록 남기기'}
            </Link>
          </div>
          <h2 className="q mt-9">{now.length ? now[0].title : '시즌 행사'}</h2>
          <p className="note mt-2">
            {now.length
              ? `${now[0].benefit}. ${periodText(now[0].from, now[0].to)}. ${(brought.booked[now[0].id] ?? []).length ? `이 행사로 신청한 예약은 ${brought.booked[now[0].id].length}건이에요. ` : ''}${eventState(now[0], x.today) === 'live' ? '지금 손님 화면에 초대장이 떠올라요.' : '아직 손님에게는 안 보여요.'}`
              : '행사를 올리면 그 기간에만 손님 화면에 초대장이 떠올라요.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/admin/marketing/events" className="act2 quiet">
              {now.length ? '행사 보기' : '행사 올리기'}
            </Link>
          </div>
        </div>
      </section>

      <p className="tally">
        <Link href="/admin/marketing/connect" className="inline-block py-2.5 underline underline-offset-4">
          계정 연결
        </Link>
      </p>
    </AdminShell>
  );
}
