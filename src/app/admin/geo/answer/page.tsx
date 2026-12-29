import { redirect } from 'next/navigation';
import { listGeoChecks } from '@/lib/geo-store';
import { FAQ_KEY, askGuide, missedQuestions, parseFaq } from '@/lib/faq';
import { readSiteFacts } from '@/lib/faq-facts';
import { getSiteContentMap } from '@/lib/site-content';
import { getTourCatalogEntry } from '@/lib/tour';
import { aiReady } from '@/lib/ai-write';
import AdminShell from '@/components/admin/AdminShell';
import AnswerMaker from '@/components/admin/AnswerMaker';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** 답 쓰기 — 이미 적힌 사실을 눌러 답에 넣고, AI가 못 찾는 것을 보면서 채운 뒤 올린다. */
export default async function AdminAnswerPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const question = q.trim();
  if (!question || question.length > 200) redirect('/admin/geo');

  const guide = askGuide(question);
  const [geo, map, facts] = await Promise.all([listGeoChecks(), getSiteContentMap([FAQ_KEY]), readSiteFacts(guide)]);
  const saved = parseFaq(map[FAQ_KEY]).find((i) => i.question === question);
  const missed = missedQuestions(geo.checks);
  const mine = missed.find((m) => m.question === question);
  const live = new Set(parseFaq(map[FAQ_KEY]).filter((i) => i.published).map((i) => i.question));
  const next = missed.find((m) => m.question !== question && !live.has(m.question));

  return (
    <AdminShell title="답 쓰기" back={{ href: '/admin/geo', label: '빠진 질문' }}>
      <AnswerMaker
        key={question}
        question={question}
        ask={guide.ask}
        looks={guide.looks}
        facts={facts}
        start={saved?.answer ?? ''}
        live={Boolean(saved?.published)}
        places={['자주 묻는 질문', ...guide.tours.flatMap((s) => getTourCatalogEntry(s)?.name ?? [])]}
        missed={mine ? { asked: mine.asked, rivals: mine.rivals } : null}
        next={next ? { question: next.question, ask: askGuide(next.question).ask } : null}
        ai={aiReady()}
      />
    </AdminShell>
  );
}
