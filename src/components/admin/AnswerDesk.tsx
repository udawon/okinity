import { redirect } from 'next/navigation';
import { listGeoChecks } from '@/lib/geo-store';
import { FAQ_KEY, askGuide, isTracked, missedQuestions, parseFaq, toursOf } from '@/lib/faq';
import { readGround } from '@/lib/faq-facts';
import { starterOf, unreadStarters } from '@/lib/faq-starters';
import { getSiteContentMap } from '@/lib/site-content';
import { TOUR_CATALOG } from '@/lib/tour';
import { aiReady } from '@/lib/ai-write';
import AdminShell from './AdminShell';
import AnswerMaker from './AnswerMaker';

const HOMES = {
  geo: { href: '/admin/geo', label: '빠진 질문' },
  faq: { href: '/admin/faq', label: '자주 묻는 질문' }
} as const;

/**
 * 답 쓰기 — 이미 적힌 사실을 눌러 답에 넣고, 놓을 투어를 고른 뒤 올린다.
 * AI가 놓친 질문(geo)에서는 AI가 답에서 못 찾는 것까지 보여 준다. t: 고르는 중인 투어(쉼표로 이은 slug).
 */
export default async function AnswerDesk({ from, q = '', t }: { from: keyof typeof HOMES; q?: string; t?: string }) {
  const question = q.trim().replace(/\s+/g, ' ');
  const home = HOMES[from];
  if (!question || question.length > 200) redirect(home.href);

  const [geo, map] = await Promise.all([listGeoChecks(), getSiteContentMap([FAQ_KEY])]);
  const items = parseFaq(map[FAQ_KEY]);
  const saved = items.find((i) => i.question === question);
  const tours =
    t === undefined ? (saved ? toursOf(saved) : askGuide(question).tours) : TOUR_CATALOG.map((c) => c.slug).filter((slug) => t.split(',').includes(slug));
  const { guide, facts, ground } = await readGround(question, tours);

  const missed = missedQuestions(geo.checks);
  const mine = missed.find((m) => m.question === question);
  const live = new Set(items.filter((i) => i.published).map((i) => i.question));
  const next = (from === 'geo' ? missed.map((m) => m.question).filter((x) => !live.has(x)) : unreadStarters(items).map((s) => s.question)).find((x) => x !== question);

  return (
    <AdminShell title="답 쓰기" back={home}>
      <AnswerMaker
        key={question}
        question={question}
        ask={guide.ask}
        looks={from === 'geo' ? guide.looks : []}
        facts={from === 'geo' ? facts : facts.filter((f) => f.look !== 'who')}
        ground={ground}
        start={saved?.answer || starterOf(question)?.answer || ''}
        live={Boolean(saved?.published)}
        tours={tours}
        home={home}
        missed={mine ? { asked: mine.asked, rivals: mine.rivals } : null}
        next={next ? { question: next, ask: askGuide(next).ask } : null}
        canDrop={Boolean(saved) && !starterOf(question) && !isTracked(question, geo.checks)}
        ai={aiReady()}
      />
    </AdminShell>
  );
}
