'use client';

import { useEffect, useRef, useState } from 'react';
import { markSent } from '@/app/admin/marketing-actions';
import { site } from '@/config/site.config';
import { SIZES, paint, prepare, toJpeg } from '@/lib/card-paint';
import { PLACES, PLACE_NAMES, naverTitle, postText, type Card, type Place } from '@/lib/cards';
import { copyNow } from '@/lib/copy-now';
import { safeAction } from '@/lib/safe-action';

const WRITE: Record<Place, string> = {
  instagram: 'https://www.instagram.com/',
  naver: 'https://blog.naver.com/GoBlogWrite.naver',
  tiktok: 'https://www.tiktok.com/upload',
  kakao: 'https://center-pf.kakao.com/'
};
const SHAPE: Record<Place, keyof typeof SIZES> = { instagram: 'feed', naver: 'feed', tiktok: 'tall', kakao: 'square' };
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/**
 * 네 곳에 올리기 — 인스타그램은 승인할 때 이미 올라갔고, 나머지는 한 번 누르면 사진이 내려받아지고 글이 복사되고 글쓰기 화면이 열린다.
 * 폰에서는 공유 창으로 사진을 바로 그 앱에 넘긴다.
 */
export default function PlaceDesk({ card, onChange }: { card: Card; onChange: (c: Card) => void }) {
  const files = useRef(new Map<string, File[]>());
  const [ready, setReady] = useState<string[]>([]);
  const [opened, setOpened] = useState<Place | ''>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<Place | ''>('');

  useEffect(() => {
    let on = true;
    files.current.clear();
    setReady([]);
    (async () => {
      const deck = await prepare(card);
      for (const shape of [...new Set(PLACES.filter((p) => !card.sent[p]).map((p) => SHAPE[p]))]) {
        const list: File[] = [];
        for (const [i, c] of paint(deck, SIZES[shape]).entries()) {
          if (!on) return;
          list.push(new File([await toJpeg(c)], `okinity-${card.code}-${shape === 'feed' ? '' : `${shape}-`}${String(i + 1).padStart(2, '0')}.jpg`, { type: 'image/jpeg' }));
        }
        if (!on) return;
        files.current.set(shape, list);
        setReady((r) => [...r, shape]);
      }
    })().catch(() => on && setNote('카드 그림을 만들지 못했어요. 화면을 새로 열어 주세요.'));
    return () => {
      on = false;
    };
    // 올렸다고 표시했다고 그림을 다시 만들지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.code]);

  function go(place: Place, e: React.MouseEvent) {
    const list = files.current.get(SHAPE[place]) ?? [];
    const copied = copyNow(postText(card, place, site.url));
    setNote(copied ? '' : '글이 복사되지 않았어요. 아래 글을 길게 눌러 복사하세요.');
    setOpened(place);
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: list })) {
      e.preventDefault();
      navigator.share({ files: list }).catch(() => {});
      return;
    }
    for (const f of list) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    }
  }
  async function mark(place: Place, on: boolean) {
    setBusy(place);
    const res = await safeAction(() => markSent(card.code, place, on));
    setBusy('');
    if ('card' in res && res.card) {
      onChange(res.card);
      setOpened('');
      setNote('');
    } else setNote(res.error ?? '');
  }

  return (
    <div>
      <ul className="lines">
        {PLACES.map((p) => {
          const sent = card.sent[p];
          const can = ready.includes(SHAPE[p]);
          return (
            <li key={p}>
              <div className="row">
                <span>
                  <b>{PLACE_NAMES[p]}</b>
                  <small className={`block ${sent ? 'good' : ''}`}>
                    {sent
                      ? sent.id === 'practice'
                        ? '연습으로 올렸어요. 진짜 계정에는 올라가지 않아요'
                        : `${md(sent.on)}에 올렸어요`
                      : opened === p
                        ? '사진과 글을 붙여 넣고 올리면 끝이에요'
                        : '아직이에요'}
                  </small>
                </span>
                {sent ? (
                  sent.url ? (
                    <a className="act2 quiet" href={sent.url} target="_blank" rel="noreferrer">
                      보기
                    </a>
                  ) : (
                    sent.id !== 'practice' && (
                      <button type="button" className="act2 quiet" onClick={() => mark(p, false)} disabled={busy === p}>
                        되돌리기
                      </button>
                    )
                  )
                ) : opened === p ? (
                  <button type="button" className="act2" onClick={() => mark(p, true)} disabled={busy === p}>
                    올렸어요
                  </button>
                ) : (
                  <a className="act2" href={WRITE[p]} target="_blank" rel="noreferrer" aria-disabled={!can || undefined} onClick={(e) => (can ? go(p, e) : e.preventDefault())}>
                    {can ? '사진·글 챙겨 열기' : '그림 만드는 중…'}
                  </a>
                )}
              </div>
              {opened === p && !sent && (
                <div className="pb-4">
                  {p === 'naver' && <CopyLine label="제목" text={naverTitle(card)} />}
                  <CopyLine label="글" text={postText(card, p, site.url)} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {note && (
        <p className="bad mt-3 font-extrabold" role="alert">
          {note}
        </p>
      )}
    </div>
  );
}

function CopyLine({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="copyline">
      <p>{text}</p>
      <button type="button" className="act2 quiet" onClick={() => setDone(copyNow(text))}>
        {done ? '복사했어요' : `${label} 복사`}
      </button>
    </div>
  );
}
