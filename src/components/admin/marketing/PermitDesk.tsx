'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { markPlain, permitPost } from '@/app/admin/marketing-actions';
import { cdnMedia, photoAt } from '@/lib/media';
import { safeAction } from '@/lib/safe-action';

/** 사진 허락 — 손님이 된다고 하신 날이면 한 번 누르고, 아니면 얼굴이 안 보이는 사진만 고른다. */
export default function PermitDesk({ postId, title, photos }: { postId: string; title: string; photos: { url: string; ok: boolean }[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function go(what: 'all' | 'some') {
    setBusy(what);
    const res = await safeAction(() => (what === 'all' ? permitPost(postId, true) : markPlain(picked, true)));
    if (res.error) {
      setBusy('');
      return setError(res.error);
    }
    router.refresh();
  }
  const ok = photos.filter((p) => p.ok).length + picked.length;
  return (
    <section className="now">
      <p className="why">사진 허락만 표시하면 카드가 돼요</p>
      <h2 className="small">{title}</h2>
      <p className="say">손님 얼굴이 나온 사진은 허락받은 것만 쓰기로 했어요.</p>
      <div className="do">
        <button type="button" className="act" onClick={() => go('all')} disabled={Boolean(busy)}>
          {busy === 'all' ? '표시하는 중…' : 'SNS에 써도 된다고 하셨어요'}
        </button>
      </div>
      <h3 className="q mt-12">
        여쭤보지 못했다면 <small>얼굴이 안 보이는 사진만 두 장 넘게 고르세요</small>
      </h3>
      <div className="shots wide">
        {photos.map((p) => {
          const on = p.ok || picked.includes(p.url);
          return (
            <button key={p.url} type="button" className="shot" aria-pressed={on} disabled={p.ok} onClick={() => setPicked((v) => (v.includes(p.url) ? v.filter((u) => u !== p.url) : [...v, p.url]))}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoAt(cdnMedia(p.url), 384) ?? cdnMedia(p.url)} alt="" />
              {on && <span className="lead-in">얼굴 안 보임</span>}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="bad mt-4 font-extrabold">
          {error}
        </p>
      )}
      <div className="do">
        <button type="button" className="act2" onClick={() => go('some')} disabled={Boolean(busy) || !picked.length || ok < 2}>
          {busy === 'some' ? '표시하는 중…' : '고른 사진으로 만들기'}
        </button>
      </div>
    </section>
  );
}
