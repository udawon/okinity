'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { saveAnswer } from '@/app/admin/faq-actions';
import { safeAction } from '@/lib/safe-action';
import { showFrom } from './show-from';

export type FaqCard = {
  question: string;
  ask: string;
  answer: string;
  /** 놓일 투어 한 줄 */
  place: string;
  /** 직접 알려 준 것 */
  told: string[];
  /** 근거가 된 사이트의 문장 */
  basis: string[];
  /** 그 문장이 사이트에서 바뀌었는지 */
  stale: boolean;
};

/** 미리 써 둔 답을 한 장씩 — 읽어 보고, 맞으면 올린다. 올리면 다음 장이 그 자리에 온다. */
export default function FaqDeck({ cards, posted }: { cards: FaqCard[]; posted: number }) {
  const [later, setLater] = useState<string[]>([]);
  const [gone, setGone] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const top = useRef<HTMLElement>(null);
  const left = cards.filter((c) => !gone.includes(c.question));
  // 넘긴 것은 맨 뒤로 — 한 바퀴 돌면 다시 나온다
  const [card] = [...left].sort((a, b) => later.indexOf(a.question) - later.indexOf(b.question));

  const turn = () => requestAnimationFrame(() => showFrom(top.current));

  async function post() {
    setBusy(true);
    setError('');
    const res = await safeAction(() => saveAnswer(card.question, card.answer, true));
    setBusy(false);
    if (res.error) return setError(res.error);
    setGone((g) => [...g, card.question]);
    turn();
  }

  if (!card)
    return (
      <section ref={top} className="now">
        <p className="why">미리 써 둔 답을 모두 읽었어요</p>
        <h2 className="small">{posted ? `손님이 볼 수 있는 답이 ${posted}개예요` : '손님이 새로 물은 것을 적어 주세요'}</h2>
        <div className="do">
          {posted > 0 && (
            <a className="act2" href="/ko/faq" target="_blank" rel="noreferrer">
              손님 화면에서 보기
            </a>
          )}
        </div>
      </section>
    );

  return (
    <section ref={top} className="now" aria-live="polite">
      <p className="why">답을 미리 써 뒀어요. 맞으면 올려 주세요 · 남은 질문 {left.length}개</p>
      <h2 className="small">“{card.ask}”</h2>
      <p className="answer">{card.answer}</p>
      {card.stale && (
        <p className="say">
          <b className="bad">투어 글이 바뀌었어요.</b> 답이 아직 맞는지 봐 주세요.
        </p>
      )}
      <div className="do">
        <button type="button" className="act" onClick={post} disabled={busy}>
          {busy ? '올리는 중…' : '맞아요, 올리기'}
        </button>
        <Link href={`/admin/faq/answer?q=${encodeURIComponent(card.question)}`} className="act2">
          고치기
        </Link>
        {left.length > 1 && (
          <button
            type="button"
            className="act2 quiet"
            disabled={busy}
            onClick={() => {
              setLater((l) => [...l.filter((q) => q !== card.question), card.question]);
              turn();
            }}
          >
            나중에
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="bad mt-3 font-extrabold">
          {error}
        </p>
      )}
      <details className="more-help note mt-4" key={card.question}>
        <summary>무엇을 보고 쓴 답인가요?</summary>
        <ul className="grid gap-1.5 pb-2">
          {card.told.map((t) => (
            <li key={t}>직접 알려 주신 것: {t}</li>
          ))}
          {card.basis.map((b) => (
            <li key={b}>사이트에 적힌 글: {b.replace(/^[*!\-\s]+/, '')}</li>
          ))}
          <li>보이는 곳: 자주 묻는 질문, {card.place}</li>
        </ul>
      </details>
    </section>
  );
}
