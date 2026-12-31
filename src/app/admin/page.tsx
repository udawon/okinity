import type { ReactNode } from 'react';
import Link from 'next/link';
import { getInquiryStore } from '@/lib/inquiries';
import { getSiteContentMap, CONTENT_KEYS } from '@/lib/site-content';
import { staleByLocale, syncKeys } from '@/lib/content-sync-server';
import { parseSettlementMap } from '@/lib/inquiry-settlement';
import { TOUR_CATALOG, getTourCatalogEntry, resolveTourDetail } from '@/lib/tour';
import { parseTourTimes } from '@/lib/tour-times';
import { parseBlogItems, publishedSorted } from '@/lib/blog';
import { jstDateKey } from '@/lib/visit-key';
import { getVisitStats } from '@/lib/visits';
import { listGeoChecks } from '@/lib/geo-store';
import { FAQ_KEY, askGuide, liveFaq, parseFaq } from '@/lib/faq';
import { splitMedical } from '@/lib/inquiries/types';
import { siteChecks, upcomingInquiries } from '@/lib/admin-dashboard';
import { nextTasks, type NextTask } from '@/lib/admin-next';
import AdminShell from '@/components/admin/AdminShell';
import InquiryAnswer from '@/components/admin/InquiryAnswer';

// 항상 최신 데이터를 보여줘야 하므로 동적 렌더링.
export const dynamic = 'force-dynamic';

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
const weekday = (key: string) => WEEKDAY[new Date(`${key}T00:00:00Z`).getUTCDay()];
const monthDay = (key: string) => `${Number(key.slice(5, 7))}월 ${Number(key.slice(8, 10))}일`;
const shortDate = (key: string) => `${monthDay(key)} ${weekday(key)}요일`;

function ago(iso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (min < 60) return `${min}분 전`;
  const h = Math.round(min / 60);
  return h < 24 ? `${h}시간 전` : `${Math.round(h / 24)}일 전`;
}

/** 어제·오늘은 그렇게 부른다 */
function dayName(date: string, today: string): string {
  const gap = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
  return gap === 0 ? '오늘' : gap === 1 ? '어제' : gap === -1 ? '내일' : shortDate(date);
}

type View = { why: string; title: string; facts?: string[]; say?: string; href: string; go: string; line: string; hint: string };

/** 할 일 하나를 사람 말로 — 크게 보일 때와 그다음 줄에 보일 때 모두 여기서 */
function viewOf(task: NextTask, today: string, now: number): View {
  switch (task.kind) {
    case 'inquiry': {
      const q = task.inquiry;
      const when = q.date ? `${shortDate(q.date.slice(0, 10))}${q.time ? ` ${q.time}` : ''}` : '날짜 미정';
      return {
        why: `새 문의 · ${ago(q.createdAt, now)}${task.more ? ` · 뒤에 ${task.more}건 더` : ''}`,
        title: `${q.name}\u00a0님이 기다려요`,
        facts: [q.product?.split(' · ').slice(1).join(' ') || q.product || '투어 미정', when, q.people ? `${q.people}명` : '인원 미정'],
        say: splitMedical(q.message).request,
        href: '/admin/reservations',
        go: '문의 보기',
        line: `${q.name} 님 문의에 답하기`,
        hint: ago(q.createdAt, now)
      };
    }
    case 'log': {
      const name = getTourCatalogEntry(task.slug)?.name ?? '투어';
      if (task.draft)
        return {
          why: '써 둔 글이 있어요',
          title: `${dayName(task.date, today)} 투어 기록, 올리기만 하면 돼요`,
          facts: [name, monthDay(task.date)],
          say: '한 번 읽어 보고 “공개”를 켜서 저장하면 끝이에요.',
          href: `/admin/blog/${task.draft}`,
          go: '이어서 올리기',
          line: `${dayName(task.date, today)} ${name} 기록 올리기`,
          hint: '써 둔 글'
        };
      return {
        why: '아직 기록이 없어요',
        title: `${dayName(task.date, today)} 다녀온 투어, 사진 몇 장이면 돼요`,
        facts: [name, monthDay(task.date), ...(task.people ? [`${task.people}명`] : [])],
        say: '사진을 고르고 몇 번만 누르면 글이 돼요. 읽어 보고 올리면 끝이에요.',
        href: `/admin/log?tour=${task.slug}&date=${task.date}`,
        go: '기록 남기기',
        line: `${dayName(task.date, today)} ${name} 기록 남기기`,
        hint: '2분'
      };
    }
    case 'answer': {
      const { missed, more } = task;
      return {
        why: `AI가 우리를 못 찾은 질문${more ? ` · 뒤에 ${more}개 더` : ''}`,
        title: `“${askGuide(missed.question).ask}”`,
        facts: [`${missed.asked.join(', ')}에 물었더니 오키니티가 안 나왔어요`],
        say: missed.rivals.length ? `대신 나온 곳: ${missed.rivals.slice(0, 4).join(', ')}` : undefined,
        href: `/admin/geo/answer?q=${encodeURIComponent(missed.question)}`,
        go: '답 쓰기',
        line: `“${askGuide(missed.question).ask}”에 답 쓰기`,
        hint: 'AI가 못 찾음'
      };
    }
    case 'check':
      return {
        why: '한 달에 한 번',
        title: `${Number(today.slice(5, 7))}월에도 AI에게 물어볼 때예요`,
        facts: ['질문 열 개를 그대로 복사해 묻고, 나왔는지만 표시하면 돼요'],
        say: `지난번은 ${task.last ? shortDate(task.last) : '없어요'}. 같은 날 한꺼번에 물어야 지난달과 견줄 수 있어요.`,
        href: '/admin/geo/check',
        go: '물어보러 가기',
        line: `${Number(today.slice(5, 7))}월 AI 물어보기`,
        hint: '40분'
      };
    case 'stale':
      return {
        why: '정리할 것',
        title: `날짜가 지난 문의 ${task.count}건`,
        facts: ['다녀갔으면 완료로, 오지 않았으면 취소로 바꿔 주세요'],
        href: '/admin/reservations',
        go: '정리하기',
        line: `날짜가 지난 문의 ${task.count}건 정리하기`,
        hint: '급하지 않음'
      };
    case 'site':
      return {
        why: '손님 화면에서 빠진 것',
        title: task.check.title,
        facts: [task.check.detail],
        say: task.check.items.join(', '),
        href: task.check.id === 'blog' ? '/admin/log' : task.check.href,
        go: '채우러 가기',
        line: task.check.title,
        hint: '손님 화면'
      };
  }
}

/**
 * 어드민 첫 화면 — 지금 할 일 하나가 가장 크다. 그다음 할 일과 이번 주 예약은 아래 줄로, 숫자는 맨 아래 작게.
 */
export default async function AdminTodayPage() {
  const now = new Date();
  const today = jstDateKey(now);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', hour12: false }).format(now));

  const tourKeys = TOUR_CATALOG.flatMap((t) => syncKeys(CONTENT_KEYS.tour(t.slug)));
  const [inquiries, map, visits, geo] = await Promise.all([
    getInquiryStore().then((s) => s.list()),
    getSiteContentMap([...tourKeys, CONTENT_KEYS.tourTimes, CONTENT_KEYS.blog, CONTENT_KEYS.inquirySettlement, FAQ_KEY]),
    getVisitStats(today),
    listGeoChecks()
  ]);
  const settlements = parseSettlementMap(map[CONTENT_KEYS.inquirySettlement]);
  const times = parseTourTimes(map[CONTENT_KEYS.tourTimes]);
  const posts = parseBlogItems(map[CONTENT_KEYS.blog]?.items);
  const answered = liveFaq(parseFaq(map[FAQ_KEY])).map((i) => i.question);

  const site = siteChecks({
    tours: TOUR_CATALOG.map((t) => {
      const key = CONTENT_KEYS.tour(t.slug);
      const stale = staleByLocale(map, { kind: 'tour', key, label: t.name });
      return {
        slug: t.slug,
        name: t.name,
        ko: resolveTourDetail(t.slug, map[key] ?? null),
        translationStale: stale.en + stale.ja,
        times: times[t.slug] ?? []
      };
    }),
    lastBlogDate: publishedSorted(posts)[0]?.date ?? null,
    today
  });
  const tasks = nextTasks({ today, hour, inquiries, settlements, posts, checks: geo.checks, answered, site });
  const views = tasks.map((task) => ({ task, view: viewOf(task, today, now.getTime()) }));
  const [first, ...rest] = views;
  const upcoming = upcomingInquiries(inquiries, settlements, today);

  return (
    <AdminShell title={shortDate(today)} tall>
      {first ? <Now view={first.view}>{first.task.kind === 'inquiry' && <InquiryAnswer key={first.task.inquiry.id} {...first.task.inquiry} />}</Now> : <Rest />}

      <div className="pair after">
        <section>
          <h2 className="cap">그다음</h2>
          <ul className="lines">
            {rest.slice(0, 4).map(({ view }) => (
              <li key={view.line}>
                <Link href={view.href}>
                  <b>{view.line}</b>
                  <small>{view.hint}</small>
                </Link>
              </li>
            ))}
            {!rest.length && (
              <li>
                <p className="row">더 급한 일은 없어요.</p>
              </li>
            )}
          </ul>
        </section>
        <section className="max-[860px]:mt-10">
          <h2 className="cap">앞으로 7일</h2>
          <ul className="lines">
            {upcoming.map(({ inquiry: q, date, time }) => (
              <li key={q.id}>
                <Link href="/admin/board">
                  <span className="min-w-0">
                    <b>
                      {dayName(date, today)} {time}
                    </b>
                    <small className="block truncate">
                      {q.product?.split(' · ')[1] || q.product || '투어 미정'} · {q.people ?? '?'}명 · {q.name}
                    </small>
                  </span>
                  <small>{q.status === 'confirmed' ? '확정' : '가예약'}</small>
                </Link>
              </li>
            ))}
            {!upcoming.length && (
              <li>
                <p className="row">잡힌 예약이 없어요.</p>
              </li>
            )}
          </ul>
        </section>
      </div>

      <div className="tally">
        {visits.ready ? (
          <p>
            방문 오늘 <b>{visits.today}</b> · 어제 <b>{visits.yesterday}</b> · 모두 <b>{visits.total.toLocaleString()}</b>
            {visits.since && ` (${monthDay(visits.since)}부터)`}
            <br />
            지난 7일{' '}
            {visits.days.map((d) => (
              <span key={d.date} className="mr-3 inline-block">
                {weekday(d.date)} <b>{d.count}</b>
              </span>
            ))}
          </p>
        ) : (
          <p>
            방문자를 세려면 Supabase의 SQL Editor에서 <code>docs/supabase-site-visits.sql</code>을 한 번 실행해 주세요.
          </p>
        )}
        {site.length > 0 && (
          <details>
            <summary className="cursor-pointer py-2 font-extrabold text-ink">손님 화면 점검 {site.length}가지</summary>
            <ul className="lines">
              {site.map((c) => (
                <li key={c.id}>
                  <Link href={c.href}>
                    <span>
                      <b>{c.title}</b>
                      <small className="block">
                        {c.detail} {c.items.join(', ')}
                      </small>
                    </span>
                    <small>열기</small>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {first?.task.kind !== 'log' && (
        <Link href="/admin/log" className="thumb act2">
          사진으로 투어 기록 남기기
        </Link>
      )}
    </AdminShell>
  );
}

function Now({ view, children }: { view: View; children?: ReactNode }) {
  return (
    <section className="now">
      <p className="why">{view.why}</p>
      <h2 className={view.title.length > 18 ? 'small' : undefined}>{view.title}</h2>
      {view.facts && (
        <p className="facts">
          {view.facts.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </p>
      )}
      {view.say && <p className="say">{view.say}</p>}
      {children || (
        <div className="do">
          <Link href={view.href} className="act">
            {view.go}
          </Link>
        </div>
      )}
    </section>
  );
}

/** 할 일이 하나도 없을 때 */
function Rest() {
  return (
    <section className="now">
      <p className="why">다 했어요</p>
      <h2>오늘은 바다만 보셔도 돼요</h2>
      <p className="facts">기다리는 문의도, 남길 기록도, 빠진 답도 없어요</p>
      <div className="do">
        <Link href="/admin/log" className="act">
          그래도 기록 남기기
        </Link>
      </div>
    </section>
  );
}
