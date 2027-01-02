import Link from 'next/link';
import { accountLinks } from '@/lib/accounts';
import { broughtBy, groundOf, readCards, waitingCode } from '@/lib/card-data';
import { PLACES, PLACE_NAMES, isSent } from '@/lib/cards';
import { practiceMode } from '@/lib/practice-mode';
import AdminShell from '@/components/admin/AdminShell';
import CardDesk from '@/components/admin/marketing/CardDesk';
import CardCover from '@/components/admin/marketing/CardCover';

export const dynamic = 'force-dynamic';
export const maxDuration = 120; // 인스타그램이 사진을 다 읽을 때까지 기다린다

const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/** 카드뉴스 — 올릴 카드 한 벌이 가장 크고, 기다리는 카드와 올린 카드가 데려온 손님이 그 아래로 이어진다. */
export default async function AdminCardsPage() {
  const [d, links, brought] = await Promise.all([readCards(), accountLinks(), broughtBy()]);
  const practice = practiceMode();
  // 초안이 떨어졌어도 오늘 승인해 놓고 덜 올린 카드가 있으면 그것을 마저 올리게 한다
  const unfinished = d.saved.find((c) => c.state === 'approved' && c.on === d.today && PLACES.some((p) => !c.sent[p]));
  const first = d.drafts[0] ?? unfinished;
  const rest = d.drafts.slice(1);
  const sent = d.saved.filter((c) => c.state === 'approved').sort((a, b) => b.on.localeCompare(a.on));

  return (
    <AdminShell title="카드뉴스" wide>
      {first ? (
        // 승인하면 이 화면이 새로 그려져 다음 카드가 맨 앞에 온다. 열쇠를 고정해 승인한 카드의 네 곳이 사라지지 않게 한다
        <CardDesk key="desk" card={first} fresh={!d.saved.some((c) => c.code === first.code)} linked={practice || Boolean(links.instagram)} practice={practice} {...groundOf(first, d)} more={rest.length} next={rest[0]?.code} />
      ) : (
        <section className="now">
          <p className="why">올릴 카드가 없어요</p>
          <h2 className="small">{d.waiting.length ? '사진 허락만 표시하면 카드가 돼요' : '투어 기록이 생기면 카드가 돼요'}</h2>
          <div className="do">
            <Link href={d.waiting[0] ? `/admin/marketing/cards/${waitingCode(d.waiting[0].postId)}` : '/admin/log'} className="act">
              {d.waiting.length ? '표시하러 가기' : '투어 기록 남기기'}
            </Link>
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="after">
          <h2 className="cap">기다리는 카드 {rest.length}벌</h2>
          <ul className="covers">
            {rest.map((c) => (
              <li key={c.code}>
                <Link href={`/admin/marketing/cards/${c.code}`}>
                  <CardCover card={c} fresh={!d.saved.some((s) => s.code === c.code)} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="pair after">
        <section>
          <h2 className="cap">올린 카드가 데려온 손님</h2>
          <ul className="lines">
            {sent.map((c) => {
              const asks = brought.asks[c.code] ?? [];
              const visits = brought.visits[c.code] ?? 0;
              const left = PLACES.filter((p) => !c.sent[p]);
              return (
                <li key={c.code}>
                  <Link href={`/admin/marketing/cards/${c.code}`}>
                    <span>
                      <b>{c.title}</b>
                      <small className="block">
                        {md(c.on)} · {isSent(c) ? PLACES.filter((p) => c.sent[p]).map((p) => PLACE_NAMES[p]).join(', ') : '아직 아무 데도 안 올림'}
                        {left.length > 0 && isSent(c) && ` · ${left.length}곳 남음`}
                      </small>
                      {asks.length > 0 && <small className="block good">{asks.slice(0, 4).map((a) => a.name).join(', ')} 님이 보고 문의했어요</small>}
                    </span>
                    <small className={asks.length ? 'good font-extrabold' : ''}>
                      {asks.length ? `문의 ${asks.length}` : visits ? `방문 ${visits}` : '아직'}
                    </small>
                  </Link>
                </li>
              );
            })}
            {!sent.length && (
              <li>
                <p className="row">카드를 올리면 그 카드를 보고 온 손님이 여기에 이어져요.</p>
              </li>
            )}
          </ul>
          <p className="note mt-3">링크를 눌러 들어온 손님만 셀 수 있어요. 카드를 보고 나중에 검색해서 온 손님은 알 수 없어요.</p>
        </section>
        {d.waiting.length > 0 && (
          <section className="max-[860px]:mt-10">
            <h2 className="cap">사진 허락만 표시하면 되는 기록</h2>
            <ul className="lines">
              {d.waiting.slice(0, 6).map((w) => (
                <li key={w.postId}>
                  <Link href={`/admin/marketing/cards/${waitingCode(w.postId)}`}>
                    <span>
                      <b>{w.title}</b>
                      <small className="block">
                        {md(w.date)} · 사진 {w.photos}장
                      </small>
                    </span>
                    <small>표시하기</small>
                  </Link>
                </li>
              ))}
            </ul>
            {d.waiting.length > 6 && <p className="note mt-3">지난 기록이 {d.waiting.length - 6}개 더 있어요.</p>}
          </section>
        )}
      </div>
    </AdminShell>
  );
}
