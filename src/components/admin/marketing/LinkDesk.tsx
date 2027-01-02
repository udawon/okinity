'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { cut, link } from '@/app/admin/marketing-actions';
import type { Link as Linked } from '@/lib/accounts';
import { safeAction } from '@/lib/safe-action';

const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/** 계정 하나 연결하기 — 순서를 읽고 마지막에 받은 것을 붙여 넣는다. 붙여 넣은 열쇠는 봉해 두고 다시 보여 주지 않는다. */
export default function LinkDesk({ which, name, gives, now, steps, field, practice }: {
  which: 'instagram' | 'google';
  name: string;
  /** 연결하면 무엇이 달라지는지 */
  gives: string;
  now: Linked;
  steps: { say: string; href?: string; copy?: string }[];
  field: string;
  practice: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(work: () => Promise<{ error?: string }>) {
    setBusy(true);
    setError('');
    const res = await safeAction(work);
    setBusy(false);
    if (res.error) return setError(res.error);
    setValue('');
    router.refresh();
  }
  return (
    <section>
      <h2 className="q">{name}</h2>
      <p className={`mt-1 ${now ? 'good font-extrabold' : 'note'}`}>
        {now ? `${now.name} 연결됨${now.until ? ` · ${md(now.until)}까지 쓸 수 있고, 카드를 올리면 저절로 늘어나요` : ''}` : gives}
      </p>
      <details className="more-help mt-2" open={!now}>
        <summary>{now ? '다시 연결하기' : '연결하는 순서'}</summary>
        <ol className="link-steps">
          {steps.map((s) => (
            <li key={s.say}>
              {s.say}
              {s.copy && <code>{s.copy}</code>}
              {s.href && (
                <a href={s.href} target="_blank" rel="noreferrer">
                  열기 ↗
                </a>
              )}
            </li>
          ))}
        </ol>
        <label className="field mt-5">
          <span className="q">{field}</span>
          <textarea className="box paste" rows={2} value={value} autoComplete="off" spellCheck={false} disabled={practice} placeholder={practice ? '시안에서는 연결하지 않아요' : '여기에 붙여 넣기'} onChange={(e) => setValue(e.target.value)} />
        </label>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="act2" disabled={busy || practice || !value.trim()} onClick={() => run(() => link(which, value))}>
            {busy ? '확인하는 중…' : '연결하기'}
          </button>
          {now && (
            <button type="button" className="act2 quiet" disabled={busy || practice} onClick={() => run(() => cut(which))}>
              연결 끊기
            </button>
          )}
        </div>
      </details>
      {error && (
        <p role="alert" className="bad mt-3 font-extrabold">
          {error}
        </p>
      )}
    </section>
  );
}
