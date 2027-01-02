import Link from 'next/link';
import { broughtBy, readCards } from '@/lib/card-data';
import { eventState, periodText, type EventState } from '@/lib/events';
import AdminShell from '@/components/admin/AdminShell';
import InviteCard from '@/components/event/InviteCard';

export const dynamic = 'force-dynamic';

const WORD: Record<EventState, string> = { live: '보이는 중', soon: '곧 보임', draft: '아직 안 올림', over: '끝남' };
const ORDER: EventState[] = ['live', 'soon', 'draft', 'over'];
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/** 행사와 할인 — 지금 떠 있는 초대장이 가장 크고, 그 행사로 신청한 손님이 이어진다. */
export default async function AdminEventsPage() {
  const [{ events, today }, brought] = await Promise.all([readCards(), broughtBy()]);
  const rows = events.map((e) => ({ e, state: eventState(e, today) })).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || b.e.from.localeCompare(a.e.from));
  const first = rows.find((r) => r.state === 'live') ?? rows.find((r) => r.state === 'soon');
  const rest = rows.filter((r) => r !== first);
  const say = (id: string) => {
    const booked = brought.booked[id] ?? [];
    return booked.length ? `${booked.slice(0, 4).map((b) => b.name).join(', ')} 님이 신청했어요` : '';
  };

  return (
    <AdminShell title="행사 · 할인">
      {first ? (
        <section className="ev-now">
          <div className="ev-sea">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="bg" src="/sea/film-60.webp" alt="" />
            <div className="invite" data-plain={first.e.photo ? undefined : ''}>
              <InviteCard event={first.e} />
            </div>
          </div>
          <div className="now">
            <p className="why">{first.state === 'live' ? '지금 손님 화면에 떠올라요' : `${md(first.e.showFrom)}부터 손님에게 보여요`}</p>
            <h2 className="small">{first.e.title}</h2>
            <p className="facts">
              <span>{first.state === 'live' ? `신청 ${(brought.booked[first.e.id] ?? []).length}건` : periodText(first.e.from, first.e.to)}</span>
              {first.state === 'live' && <span>{md(first.e.to)}에 저절로 내려가요</span>}
            </p>
            {say(first.e.id) && <p className="say">{say(first.e.id)}</p>}
            <div className="do">
              <Link href={`/admin/marketing/events/${first.e.id}`} className="act2">
                고치기
              </Link>
              <a href={`/ko/events/${first.e.id}`} target="_blank" rel="noreferrer" className="act2 quiet">
                손님 화면으로 보기
              </a>
              <Link href="/admin/marketing/events/new" className="act2 quiet">
                새 행사 쓰기
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="now">
          <p className="why">지금 떠 있는 초대장이 없어요</p>
          <h2 className="small">다음 행사를 준비해 볼까요?</h2>
          <p className="say">혜택과 기간만 적으면 그 기간에만 첫 화면 바다에서 초대장이 떠올라요. 끝나는 날이 지나면 저절로 내려가요.</p>
          <div className="do">
            <Link href="/admin/marketing/events/new" className="act">
              행사 쓰기
            </Link>
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="after">
          <h2 className="cap">다른 행사</h2>
          <ul className="lines">
            {rest.map(({ e, state }) => (
              <li key={e.id}>
                <Link href={`/admin/marketing/events/${e.id}`}>
                  <span>
                    <b>{e.title}</b>
                    <small className="block">
                      {e.benefit} · {periodText(e.from, e.to)}
                    </small>
                    {say(e.id) && <small className="block good">{say(e.id)}</small>}
                  </span>
                  <small className={state === 'live' ? 'good font-extrabold' : ''}>{WORD[state]}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AdminShell>
  );
}
