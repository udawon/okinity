import { redirect } from 'next/navigation';
import { accountLinks } from '@/lib/accounts';
import { displayTitle } from '@/lib/blog';
import { groundOf, readCards, waitingCode } from '@/lib/card-data';
import { photosOf } from '@/lib/cards';
import { practiceMode } from '@/lib/practice-mode';
import AdminShell from '@/components/admin/AdminShell';
import CardDesk from '@/components/admin/marketing/CardDesk';
import PermitDesk from '@/components/admin/marketing/PermitDesk';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** 카드 한 벌 — 초안이면 보고 승인하고, 올린 것이면 네 곳에 올라간 모습을 본다. 사진 허락을 기다리는 기록이면 표시부터. */
export default async function AdminCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [d, links] = await Promise.all([readCards(), accountLinks()]);
  const practice = practiceMode();
  const back = { href: '/admin/marketing/cards', label: '카드뉴스' };
  const card = d.drafts.find((c) => c.code === id) ?? d.saved.find((c) => c.code === id);
  if (card) {
    const rest = d.drafts.filter((c) => c.code !== id);
    return (
      <AdminShell title={card.title} back={back} wide>
        <CardDesk key={card.code} card={card} fresh={!d.saved.some((c) => c.code === id)} linked={practice || Boolean(links.instagram)} practice={practice} {...groundOf(card, d)} more={card.state === 'approved' ? 0 : rest.length} next={rest[0]?.code} />
      </AdminShell>
    );
  }
  const wait = d.waiting.find((w) => waitingCode(w.postId) === id);
  const post = wait && d.posts.find((p) => p.id === wait.postId);
  if (!post) redirect('/admin/marketing/cards');
  return (
    <AdminShell title="사진 허락" back={back}>
      <PermitDesk postId={post.id} title={displayTitle(post.title)} photos={photosOf(post, d.marks)} />
    </AdminShell>
  );
}
