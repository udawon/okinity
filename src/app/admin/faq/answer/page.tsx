import AnswerDesk from '@/components/admin/AnswerDesk';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** 손님이 자주 묻는 질문에 답 쓰기 */
export default async function AdminFaqAnswerPage({ searchParams }: { searchParams: Promise<{ q?: string; t?: string }> }) {
  return <AnswerDesk from="faq" {...await searchParams} />;
}
