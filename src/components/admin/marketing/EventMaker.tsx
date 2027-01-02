'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { dropEvent, saveEvent } from '@/app/admin/marketing-actions';
import { eventProblem, eventState, offText, periodText, type SeaEvent } from '@/lib/events';
import { cdnMedia, photoAt } from '@/lib/media';
import { safeAction } from '@/lib/safe-action';
import { uploadMediaFile } from '@/lib/upload-client';
import InviteCard from '@/components/event/InviteCard';

type Tour = { slug: string; name: string };
const OFFS: [SeaEvent['off']['kind'], string][] = [['none', '할인 없음'], ['person', '한 분마다'], ['team', '한 팀에'], ['percent', '몇 퍼센트']];

/**
 * 행사 쓰기 — 포뇨강사가 폰으로. 적는 대로 손님이 볼 초대장이 바로 위에서 바뀐다.
 * 혜택과 기간만 적으면 띄울 수 있고, 나머지는 고르지 않으면 가장 흔한 쪽이다.
 */
export default function EventMaker({ start, isNew, groups, photos, today, months }: {
  start: SeaEvent;
  isNew: boolean;
  groups: { name: string; tours: Tour[] }[];
  /** 써도 되는 사진들 */
  photos: string[];
  today: string;
  /** 누르면 기간이 채워지는 달 */
  months: { label: string; from: string; to: string }[];
}) {
  const router = useRouter();
  const [e, setE] = useState(start);
  const [busy, setBusy] = useState<'' | 'up' | 'keep' | 'drop' | 'photo'>('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [sure, setSure] = useState(false);
  const note = useRef<HTMLParagraphElement>(null);
  const set = (p: Partial<SeaEvent>) => {
    setSaved('');
    setE((v) => ({ ...v, ...p }));
  };
  const state = eventState(start, today);
  const shown = start.published && state !== 'over';

  async function save(published: boolean) {
    setError('');
    const next = { ...e, title: e.title.trim(), benefit: e.benefit.trim(), published };
    const lack = !next.benefit ? '무엇을 드리는지 적어 주세요.' : !next.title ? '행사 이름을 적어 주세요.' : published ? eventProblem(next, today) : null;
    if (lack) {
      setError(lack);
      return requestAnimationFrame(() => note.current?.scrollIntoView({ block: 'center' }));
    }
    setBusy(published ? 'up' : 'keep');
    const res = await safeAction(() => saveEvent(next));
    setBusy('');
    if (res.error) return setError(res.error);
    if (isNew || !published || !shown) router.push('/admin/marketing/events');
    else setSaved('바꾼 대로 손님 화면에 보여요.');
  }
  async function drop() {
    setBusy('drop');
    const res = await safeAction(() => dropEvent(e.id));
    if (!res.error) return router.push('/admin/marketing/events');
    setBusy('');
    setError(res.error);
  }
  async function add(file?: File) {
    if (!file) return;
    setBusy('photo');
    setError('');
    try {
      set({ photo: (await uploadMediaFile(file, 'events')).url });
    } catch (x) {
      setError(x instanceof Error ? x.message : '사진을 올리지 못했어요.');
    } finally {
      setBusy('');
    }
  }
  const toggle = (slug: string) => set({ tours: e.tours.includes(slug) ? e.tours.filter((s) => s !== slug) : [...e.tours, slug] });
  const mine = e.photo && !photos.includes(e.photo) ? [e.photo, ...photos] : photos;

  return (
    <div className="ev">
      <div className="ev-see">
        <div className="ev-sea">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="bg" src="/sea/film-phone.webp" alt="" />
          <div className="invite" data-plain={e.photo ? undefined : ''}>
            <InviteCard event={{ ...e, title: e.title || '행사 이름', benefit: e.benefit || '무엇을 드리나요?' }} />
          </div>
        </div>
        <p className="note mt-3">손님 첫 화면 아래에서 이렇게 떠올라요. 금액은 투어 화면과 예약에서만 보여요.</p>
      </div>

      <div className="log">
        <section>
          <label className="field">
            <span className="q">무엇을 드리나요?</span>
            <input className="box" value={e.benefit} maxLength={60} placeholder="예: 수중 사진 원본을 모두 드려요" onChange={(x) => set({ benefit: x.target.value })} />
          </label>
          <label className="field mt-6">
            <span className="q">행사 이름</span>
            <input className="box" value={e.title} maxLength={40} placeholder="예: 새해 첫 바다" onChange={(x) => set({ title: x.target.value })} />
          </label>
        </section>

        <section>
          <p className="q">
            언제 오시는 분께 드리나요? <small>{periodText(e.from, e.to)}</small>
          </p>
          <div className="chips">
            {months.map((m) => (
              <button key={m.label} type="button" className="chip" aria-pressed={e.from === m.from && e.to === m.to} onClick={() => set({ from: m.from, to: m.to })}>
                {m.label}
              </button>
            ))}
          </div>
          <div className="ev-days">
            <label>
              시작
              <input type="date" value={e.from} onChange={(x) => x.target.value && set({ from: x.target.value, ...(x.target.value > e.to ? { to: x.target.value } : {}) })} />
            </label>
            <label>
              끝
              <input type="date" value={e.to} min={e.from} onChange={(x) => x.target.value && set({ to: x.target.value })} />
            </label>
          </div>
        </section>

        <section>
          <p className="q">어느 투어에 드리나요?</p>
          <div className="chips">
            <button type="button" className="chip" aria-pressed={!e.tours.length} onClick={() => set({ tours: [] })}>
              모든 투어
            </button>
            {groups.map((g) => {
              const all = g.tours.every((t) => e.tours.includes(t.slug));
              const rest = e.tours.filter((slug) => !g.tours.some((t) => t.slug === slug));
              return (
                <button key={g.name} type="button" className="chip" aria-pressed={all} onClick={() => set({ tours: all ? rest : [...rest, ...g.tours.map((t) => t.slug)] })}>
                  {g.name}
                </button>
              );
            })}
          </div>
          <details className="more-help mt-2" open={start.tours.length > 0 || undefined}>
            <summary>하나씩 고르기</summary>
            <div className="chips !mt-1">
              {groups.flatMap((g) => g.tours).map((t) => (
                <button key={t.slug} type="button" className="chip" aria-pressed={e.tours.includes(t.slug)} onClick={() => toggle(t.slug)}>
                  {t.name}
                </button>
              ))}
            </div>
          </details>
        </section>

        <section>
          <p className="q">할인도 있나요?</p>
          <div className="chips">
            {OFFS.map(([kind, label]) => (
              <button key={kind} type="button" className="chip" aria-pressed={e.off.kind === kind} onClick={() => set({ off: { kind, amount: kind === 'none' || kind === 'percent' || e.off.kind === 'percent' ? 0 : e.off.amount } })}>
                {label}
              </button>
            ))}
          </div>
          {e.off.kind !== 'none' && (
            <label className="ev-off">
              <input
                className="box"
                inputMode="numeric"
                autoFocus
                aria-label={e.off.kind === 'percent' ? '할인 퍼센트' : '할인 금액(엔)'}
                value={e.off.amount ? e.off.amount.toLocaleString('ko-KR') : ''}
                placeholder={e.off.kind === 'percent' ? '10' : '1,000'}
                onChange={(x) => set({ off: { ...e.off, amount: Math.min(1_000_000, Number(x.target.value.replace(/\D/g, '')) || 0) } })}
              />
              <span>{e.off.kind === 'percent' ? '% 할인' : '엔 할인'}</span>
              {offText(e.off) && <small className="note">손님에게는 “{offText(e.off)}”으로 보여요</small>}
            </label>
          )}
        </section>

        <section>
          <p className="q">
            초대장 사진 <small>바다나 사람이 크게 나온 것이 좋아요</small>
          </p>
          <div className="shots wide-3">
            <label className="add">
              {busy === 'photo' ? '올리는 중…' : '내 사진 올리기'}
              <input type="file" accept="image/*" disabled={Boolean(busy)} onChange={(x) => { void add(x.target.files?.[0]); x.target.value = ''; }} />
            </label>
            {mine.map((u) => (
              <button key={u} type="button" className="shot" aria-pressed={e.photo === u} aria-label="이 사진 쓰기" onClick={() => set({ photo: e.photo === u ? '' : u })}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoAt(cdnMedia(u), 384) ?? cdnMedia(u)} alt="" loading="lazy" />
                {e.photo === u && <span className="lead-in">초대장</span>}
              </button>
            ))}
          </div>
          <p className="note mt-3">손님 얼굴이 보이는 사진은 SNS에 써도 된다고 하신 분의 것만 올려 주세요.</p>
        </section>

        <section>
          <label className="field">
            <span className="q">
              더 알려 드릴 것 <small>비워도 돼요</small>
            </span>
            <textarea className="box" rows={4} maxLength={1500} value={e.body} placeholder="초대장을 누른 손님이 읽어요" onChange={(x) => set({ body: x.target.value })} />
          </label>
          <div className="mt-6">
            <p className="q">초대장은 언제부터 보일까요?</p>
            <div className="chips">
              <button type="button" className="chip" aria-pressed={e.showFrom <= today} onClick={() => set({ showFrom: today })}>
                지금부터
              </button>
              <label className="chip" aria-pressed={e.showFrom > today}>
                <span className="mr-3">이날부터</span>
                <input type="date" aria-label="초대장이 보이기 시작하는 날" min={today} max={e.to} value={e.showFrom > today ? e.showFrom : ''} onChange={(x) => set({ showFrom: x.target.value || today })} />
              </label>
            </div>
          </div>
        </section>

        <div className="final">
          {error && (
            <p ref={note} role="alert" className="bad font-extrabold">
              {error}
            </p>
          )}
          {saved && (
            <p role="status" className="good font-extrabold">
              {saved}
            </p>
          )}
          <button type="button" className="act" disabled={Boolean(busy)} onClick={() => save(true)}>
            {busy === 'up' ? '올리는 중…' : shown ? '바꾼 대로 올리기' : e.showFrom > today ? '이날부터 띄우기' : '초대장 띄우기'}
          </button>
          <button type="button" className="act2 quiet" disabled={Boolean(busy)} onClick={() => save(false)}>
            {busy === 'keep' ? '두는 중…' : shown ? '내리기' : '아직 두기'}
          </button>
        </div>
        {!isNew && (
          <p className="mt-6">
            {sure ? (
              <>
                <button type="button" className="act2 warn" disabled={Boolean(busy)} onClick={drop}>
                  {busy === 'drop' ? '지우는 중…' : '정말 지우기'}
                </button>{' '}
                <button type="button" className="act2 quiet" onClick={() => setSure(false)}>
                  그대로 두기
                </button>
              </>
            ) : (
              <button type="button" className="note underline underline-offset-4 min-h-[44px]" onClick={() => setSure(true)}>
                이 행사 지우기
              </button>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
