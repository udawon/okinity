import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { readCards } from '@/lib/card-data';
import { photosOf } from '@/lib/cards';
import { seedOf } from '@/lib/photo-seeds';
import type { SeaEvent } from '@/lib/events';
import { TOUR_CATALOG } from '@/lib/tour';
import AdminShell from '@/components/admin/AdminShell';
import EventMaker from '@/components/admin/marketing/EventMaker';

export const dynamic = 'force-dynamic';

const PHOTOS = 23;
const lastOf = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
const nextOf = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 7);

/** 행사 하나 쓰기·고치기. 새로 쓰면 이번 달 남은 날이 먼저 골라져 있다. */
export default async function AdminEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { events, posts, marks, today } = await readCards();
  const isNew = id === 'new';
  const found = events.find((e) => e.id === id);
  if (!isNew && !found) redirect('/admin/marketing/events');

  const now = today.slice(0, 7);
  const next = nextOf(now);
  const after = nextOf(next);
  const name = (m: string) => `${Number(m.slice(5, 7))}월`;
  const months = [
    { label: `이번 달 (${name(now)})`, from: today, to: lastOf(now) },
    { label: `다음 달 (${name(next)})`, from: `${next}-01`, to: lastOf(next) },
    { label: `${name(after)}`, from: `${after}-01`, to: lastOf(after) }
  ];
  const fresh: SeaEvent = {
    id: `e${randomUUID().replace(/-/g, '').slice(0, 7)}`, title: '', benefit: '', body: '', photo: '', from: months[0].from, to: months[0].to, showFrom: today, tours: [], off: { kind: 'none', amount: 0 }, published: false
  };
  const photos = [...new Set([...posts].filter((p) => p.published).sort((a, b) => b.date.localeCompare(a.date)).flatMap((p) => photosOf(p, marks).filter((x) => x.ok).map((x) => x.url)))].slice(0, PHOTOS);
  const groups = [...new Map(TOUR_CATALOG.map((t) => [t.categoryTitle, t])).keys()].map((n) => ({ name: n, tours: TOUR_CATALOG.filter((t) => t.categoryTitle === n).map((t) => ({ slug: t.slug, name: t.name })) }));

  return (
    <AdminShell title={found ? found.title : '행사 쓰기'} back={{ href: '/admin/marketing/events', label: '행사 · 할인' }}>
      <EventMaker key={found?.id ?? 'new'} start={found ?? { ...fresh, photo: photos.find((u) => seedOf(u)?.wide !== false) ?? photos[0] ?? '' }} isNew={isNew} groups={groups} photos={photos} today={today} months={months} />
    </AdminShell>
  );
}
