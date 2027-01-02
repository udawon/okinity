'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { logExposure } from '@/app/admin/marketing-actions';
import { copyNow } from '@/lib/copy-now';
import { safeAction } from '@/lib/safe-action';
import type { Do } from './exposure-words';

/** 노출을 올리려고 지금 할 일 하나 — 누르면 그 일을 하는 자리로 가고, 하고 나면 그때의 숫자를 적어 둔다. */
export default function NextMove({ move }: { move: Do }) {
  const router = useRouter();
  const [went, setWent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function done() {
    setBusy(true);
    const res = await safeAction(() => logExposure(move.done!));
    setBusy(false);
    if (res.error) return setError(res.error);
    setWent(false);
    router.refresh();
  }
  const act = went && move.done ? 'act2' : 'act';
  return (
    <section className="now">
      <p className="why">{move.why}</p>
      <h2 className={move.title.length > 16 ? 'small' : undefined}>{move.title}</h2>
      <p className="facts">
        {move.facts.map((f) => (
          <span key={f}>{f}</span>
        ))}
      </p>
      {move.say && <p className="say">{move.say}</p>}
      <div className="do">
        {move.go.out ? (
          <a
            className={act}
            href={move.go.href}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              if (move.copy && !copyNow(move.copy)) setError('주소가 복사되지 않았어요. 위의 주소를 길게 눌러 복사해 주세요.');
              setWent(true);
            }}
          >
            {move.go.label}
          </a>
        ) : (
          <Link className={act} href={move.go.href}>
            {move.go.label}
          </Link>
        )}
        {move.done && (
          <button type="button" className={went ? 'act' : 'act2 quiet'} onClick={done} disabled={busy}>
            {busy ? '적는 중…' : '했어요'}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="bad mt-4 font-extrabold">
          {error}
        </p>
      )}
    </section>
  );
}
