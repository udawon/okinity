import Link from 'next/link';
import type { Numbers, Row } from '@/lib/exposure';
import { readExposure } from '@/lib/exposure-data';
import AdminShell from '@/components/admin/AdminShell';
import NextMove from '@/components/admin/marketing/NextMove';
import SearchChart from '@/components/admin/marketing/SearchChart';
import { doneName, pageName, wordsOf } from '@/components/admin/marketing/exposure-words';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const n = (v: number) => v.toLocaleString('ko-KR');
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const SEARCH_JOBS = new Set(['list', 'rank', 'click']);

/** 구글 검색 — 나온 횟수와 눌린 횟수, 그리고 한 일 뒤에 달라졌는지. 숫자는 모두 서치콘솔에서 온다. */
export default async function AdminSearchPage() {
  const x = await readExposure();
  const s = x.search.data;
  const numbers = (path: string) => s?.pages.find((p) => p.name === path)?.now ?? null;
  const job = x.tasks.find((t) => SEARCH_JOBS.has(t.kind));
  const lists = x.done.filter((d) => d.done.kind === 'list');
  const marks = [...new Map(x.done.filter((d) => SEARCH_JOBS.has(d.done.kind)).map(({ done }) => [done.on, done])).values()]
    .map((d) => {
      const same = x.done.filter((o) => o.done.on === d.on && o.done.kind === 'list').length;
      return { on: d.on, name: d.kind === 'list' ? (same > 1 ? `화면 ${same}개를 구글에 알림` : `${doneName(d)} 알림`) : `${doneName(d)} 고침` };
    })
    .sort((a, b) => a.on.localeCompare(b.on));

  if (!s)
    return (
      <AdminShell title="구글 검색">
        <section className="now">
          <p className="why">{x.search.linked ? '연결은 됐는데 못 읽었어요' : '아직 연결하지 않았어요'}</p>
          <h2 className="small">구글에서 몇 번 나오는지 여기서 바로 봐요</h2>
          <p className="say">{x.search.error ?? '서치콘솔을 한 번 연결하면 날마다 저절로 읽어 와요. 읽기만 하고, 구글의 것은 아무것도 바꾸지 않아요.'}</p>
          <div className="do">
            <Link href="/admin/marketing/connect" className="act">
              연결하기
            </Link>
          </div>
        </section>
        <Listed rows={lists} />
      </AdminShell>
    );

  const missing = s.listed.filter((p) => !p.listed && !lists.some((d) => d.done.path === p.path));
  return (
    <AdminShell title="구글 검색">
      <section>
        <p className="note">
          {md(s.from)}부터 {md(s.to)}까지 28일{s.pretend && <b className="bad"> · 연습용으로 지어낸 숫자예요</b>}
        </p>
        <dl className="big2">
          <Big label="검색에 나온 횟수" now={s.now.impressions} before={s.before.impressions} />
          <Big label="눌러서 들어온 횟수" now={s.now.clicks} before={s.before.clicks} />
        </dl>
        <h2 className="cap mt-9">날마다 나온 횟수</h2>
        <SearchChart days={s.days} marks={marks} today={x.today} />
        <details className="more-help mt-2">
          <summary>주마다 숫자로 보기</summary>
          <div className="tbl reads">
            <table>
              <thead>
                <tr>
                  <th scope="col">주</th>
                  <th scope="col">보임</th>
                  <th scope="col">눌림</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 8 }, (_, i) => s.days.slice(i * 7, i * 7 + 7)).map((week) => (
                  <tr key={week[0].day}>
                    <th scope="row">{md(week[0].day)}부터</th>
                    <td>{n(week.reduce((k, d) => k + d.impressions, 0))}</td>
                    <td>{n(week.reduce((k, d) => k + d.clicks, 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      {job && (
        <div className="after">
          <NextMove key={job.id} move={wordsOf(job, x.today, numbers)} />
        </div>
      )}

      <div className="pair after">
        <Rows title="손님이 찾은 말" rows={s.queries} name={(r) => r.name} empty="아직 구글이 알려 준 말이 없어요. 찾은 사람이 아주 적으면 구글이 말을 숨겨요." />
        <Rows title="나온 화면" rows={s.pages} name={(r) => pageName(r.name)} empty="아직 나온 화면이 없어요." />
      </div>
      <p className="note mt-3">순위는 나올 때마다의 평균이에요. 1이 맨 위이고, 10까지가 대개 첫 화면이에요. 구글 숫자는 사흘쯤 늦게 나와요.</p>

      <Listed rows={lists} />
      {missing.length > 0 && (
        <section className="after">
          <h2 className="cap">구글에 아직 없는 화면</h2>
          <ul className="lines">
            {missing.map((p) => (
              <li key={p.path}>
                <a href={p.link} target="_blank" rel="noreferrer">
                  <span>
                    <b>{pageName(p.path)}</b>
                    {p.state && <small className="block">{p.state}</small>}
                  </span>
                  <small>알리러 가기 ↗</small>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AdminShell>
  );
}

function Big({ label, now, before }: { label: string; now: number; before: number }) {
  const d = now - before;
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {n(now)}
        <small className={d > 0 ? 'good' : d < 0 ? 'bad' : ''}>{d ? `${n(Math.abs(d))}번 ${d > 0 ? '늘었어요' : '줄었어요'}` : '그대로예요'}</small>
      </dd>
      <dd className="was">그전 28일은 {n(before)}번</dd>
    </div>
  );
}

const place = (v: Numbers) => (v.impressions ? v.position.toFixed(0) : '–');
function Rows({ title, rows, name, empty }: { title: string; rows: Row[]; name: (r: Row) => string; empty: string }) {
  return (
    <section className="max-[860px]:[&+section]:mt-10">
      <h2 className="cap">{title}</h2>
      {rows.length ? (
        <div className="tbl reads hits">
          <table>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">{title}</span>
                </th>
                <th scope="col">보임</th>
                <th scope="col">눌림</th>
                <th scope="col">순위</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 12).map((r) => (
                <tr key={r.name}>
                  <th scope="row">{name(r)}</th>
                  <td>
                    {n(r.now.impressions)}
                    <small>전 {n(r.before.impressions)}</small>
                  </td>
                  <td>
                    {n(r.now.clicks)}
                    <small>전 {n(r.before.clicks)}</small>
                  </td>
                  <td>
                    {place(r.now)}
                    <small>전 {place(r.before)}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="note mt-3">{empty}</p>
      )}
    </section>
  );
}

const FIRST_LISTED = 4;
/** 아직 안 읽어 간 것이 위로 */
function Listed({ rows }: { rows: Awaited<ReturnType<typeof readExposure>>['done'] }) {
  if (!rows.length) return null;
  const order = [...rows].sort((a, b) => Number(a.after.tone === 'good') - Number(b.after.tone === 'good'));
  const read = rows.filter((r) => r.after.tone === 'good').length;
  const line = ({ done, after }: (typeof rows)[number]) => (
    <li key={done.id}>
      <div className="row">
        <span>
          <b>{doneName(done)}</b>
          <small className="block">{after.detail}</small>
        </span>
        <small className={`font-extrabold ${after.tone}`}>{after.state}</small>
      </div>
    </li>
  );
  return (
    <section className="after scroll-mt-24" id="listed">
      <h2 className="cap">
        구글에 알린 화면 {rows.length}개 · 그 뒤 읽어 간 것 {read}개
      </h2>
      <ul className="lines">{order.slice(0, FIRST_LISTED).map(line)}</ul>
      {order.length > FIRST_LISTED && (
        <details className="more-help mt-2">
          <summary>나머지 {order.length - FIRST_LISTED}개 보기</summary>
          <ul className="lines">{order.slice(FIRST_LISTED).map(line)}</ul>
        </details>
      )}
    </section>
  );
}
