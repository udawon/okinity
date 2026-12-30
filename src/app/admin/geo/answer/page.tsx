import AnswerDesk from '@/components/admin/AnswerDesk';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** 빠진 질문에 답 쓰기 */
export default async function AdminGeoAnswerPage({ searchParams }: { searchParams: Promise<{ q?: string; t?: string }> }) {
  return <AnswerDesk from="geo" {...await searchParams} />;
}
