'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { approveCard, polishCaption, saveCard, skipCard, type Approved } from '@/app/admin/marketing-actions';
import { SIZES, paint, prepare, toJpeg } from '@/lib/card-paint';
import type { Card, Shot } from '@/lib/cards';
import { freshWords } from '@/lib/fact-guard';
import { cdnMedia, photoAt } from '@/lib/media';
import { polishPrompt, takeReply } from '@/lib/polish';
import { safeAction } from '@/lib/safe-action';
import { putFile } from '@/lib/upload-client';
import GeminiHelp from '../GeminiHelp';
import { showFrom } from '../show-from';
import CardReel from './CardReel';
import PlaceDesk from './PlaceDesk';

const KIND: Record<Card['kind'], string> = { log: '투어 기록', info: '자주 묻는 질문', event: '행사' };

/**
 * 카드 책상 — 넘겨 보고 승인한다. 고칠 것이 있으면 그 카드를 눌러 그 자리에서 고친다.
 * 인스타그램은 승인하면 바로 올라가고, 나머지 세 곳은 이어서 한 번씩만 누른다.
 */
export default function CardDesk({
  card: start,
  fresh,
  linked,
  practice,
  source,
  spare,
  more = 0,
  next: following
}: {
  card: Card;
  /** 아직 아무도 고치지 않은 초안 */
  fresh: boolean;
  /** 승인하면 인스타그램에 바로 올라가는지 */
  linked: boolean;
  practice: boolean;
  /** 이 카드의 사실이 나온 글 — 다듬은 글을 여기에 견준다 */
  source: string;
  /** 아직 안 쓴, 써도 되는 사진들 */
  spare: string[];
  more?: number;
  /** 다 올린 뒤 이어서 볼 카드 */
  next?: string;
}) {
  const [card, setCard] = useState(start);
  // 승인한 뒤에는 목록의 맨 앞(start)이 이미 다음 카드다
  const next = start.code === card.code ? following : start.code;
  const [pick, setPick] = useState(-1);
  const [busy, setBusy] = useState<'' | 'make' | 'send' | 'save' | 'skip' | 'ai'>('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Approved | null>(null);
  const [before, setBefore] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [asked, setAsked] = useState(false);
  const [ready, setReady] = useState(!fresh);
  const top = useRef<HTMLDivElement>(null);
  const keep = useRef<Promise<unknown>>(Promise.resolve());
  const touched = useRef(false);

  const change = (p: Partial<Card>) => {
    touched.current = true;
    setCard((c) => ({ ...c, ...p }));
  };
  const shot = (i: number, p: Partial<Shot>) => change({ shots: card.shots.map((s, k) => (k === i ? { ...s, ...p } : s)) });
  function move(i: number, by: number) {
    const shots = [...card.shots];
    const [s] = shots.splice(i, 1);
    shots.splice(i + by, 0, s);
    change({ shots });
    setPick(i + by);
  }
  /** 고치던 칸을 떠날 때 둔다 — 창을 닫아도 고친 것이 남게 */
  function store() {
    if (!touched.current) return;
    touched.current = false;
    const now = card;
    keep.current = keep.current.then(() => safeAction(() => saveCard(now))).then((r) => r.error && setError(r.error));
  }

  async function approve() {
    setError('');
    setPick(-1);
    setBusy('make');
    try {
      await keep.current;
      const deck = await prepare(card);
      const pages = paint(deck, SIZES.feed);
      const images: string[] = [];
      for (const [i, c] of (linked ? pages : pages.slice(0, 1)).entries())
        images.push(await putFile(new File([await toJpeg(c)], `${card.code}-${i + 1}.jpg`, { type: 'image/jpeg' }), 'sns'));
      setBusy('send');
      const res = (await safeAction(() => approveCard(card, images))) as Approved;
      if (res.error || !res.card) return setError(res.error ?? '올리지 못했어요.');
      setCard(res.card);
      setResult(res);
      requestAnimationFrame(() => showFrom(top.current));
    } catch (e) {
      setError(e instanceof Error ? e.message : '카드를 만들지 못했어요.');
    } finally {
      setBusy('');
    }
  }
  async function skip() {
    setBusy('skip');
    const res = await safeAction(() => skipCard(card));
    if (res.error) {
      setBusy('');
      return setError(res.error);
    }
    location.assign(next ? `/admin/marketing/cards/${next}` : '/admin/marketing/cards');
  }

  const [body, hash] = split(card.caption);
  const known = `${source}\n${card.title} ${card.sub}\n${start.caption}`;
  function take(reply: string) {
    const res = takeReply(reply, `${known}\n${body}`, '');
    if ('error' in res) return setError(res.error);
    setError('');
    setBefore(body);
    setRemoved(res.removed);
    setAsked(false);
    change({ caption: join(res.text, hash) });
  }
  async function auto(): Promise<boolean> {
    setBusy('ai');
    const res = await safeAction(() => polishCaption(known, body));
    setBusy('');
    if (!('text' in res) || !res.text) return false;
    take(res.text);
    return true;
  }
  const odd = before === null ? [] : freshWords(body, `${known}\n${before}`);
  const s = card.shots[pick];
  const done = card.state === 'approved';

  return (
    <div ref={top}>
      <section className="desk">
        <div className="desk-say">
          {done ? (
            <>
              <p className="why">{result?.instagram === 'failed' ? '승인은 됐지만 인스타그램에 못 올렸어요' : result?.instagram === 'practice' ? '연습으로 올렸어요' : card.sent.instagram ? '인스타그램에 올라갔어요' : '승인했어요'}</p>
              <h2 className="small">{card.title}</h2>
              {result?.note && <p className="bad mt-3 font-extrabold">{result.note}</p>}
              {result?.instagram === 'failed' && (
                <button type="button" className="act mt-4" onClick={approve} disabled={Boolean(busy)}>
                  {busy ? '다시 올리는 중…' : '인스타그램에 다시 올리기'}
                </button>
              )}
              <div className="mt-5">
                <PlaceDesk card={card} onChange={setCard} />
              </div>
              <div className="do">
                <Link href={next ? `/admin/marketing/cards/${next}` : '/admin/marketing/cards'} className="act2 quiet">
                  {next ? '다음 카드 보기' : '카드 목록으로'}
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="why">
                {KIND[card.kind]}에서 만든 카드{more > 0 && ` · 뒤에 ${more}벌 더`}
              </p>
              <h2 className="small">{card.title}</h2>
              <p className="say">{pick < 0 ? '넘겨 보고 괜찮으면 올리세요. 고칠 카드는 누르면 열려요.' : `${pick + 1}번째 카드를 고치는 중이에요.`}</p>
              <div className="do">
                <button type="button" className="act" onClick={approve} disabled={Boolean(busy) || !ready}>
                  {busy === 'make' ? '그림 만드는 중…' : busy === 'send' ? '올리는 중…' : linked ? '승인하고 인스타그램에 올리기' : '승인하기'}
                </button>
                <button type="button" className="act2 quiet" onClick={skip} disabled={Boolean(busy)}>
                  {busy === 'skip' ? '넘기는 중…' : '이건 올리지 않기'}
                </button>
              </div>
              {practice && <p className="note mt-4">시안이라 진짜 인스타그램에는 올라가지 않아요.</p>}
              {!linked && !practice && (
                <p className="note mt-4">
                  인스타그램이 아직 연결되지 않았어요. 승인하면 사진과 글을 챙겨 드려요.{' '}
                  <Link href="/admin/marketing/connect" className="inline-block py-1 underline underline-offset-4">
                    연결하기
                  </Link>
                </p>
              )}
              {error && (
                <p role="alert" className="bad mt-4 font-extrabold">
                  {error}
                </p>
              )}
            </>
          )}
        </div>
        <CardReel
          card={card}
          fresh={fresh}
          onReady={(c) => {
            setCard(c);
            setReady(true);
          }}
          selected={pick}
          onSelect={done ? undefined : (i) => { store(); setPick(i); }}
        />
      </section>

      {!done && s && (
        <section className="fix" key={`${pick}-${s.url}`}>
          <Spot shot={s} onPick={(fx, fy) => shot(pick, { fx, fy })} />
          <div onBlur={store}>
            {pick === 0 ? (
              <>
                <label className="field">
                  <span className="q">표지의 큰 글</span>
                  <input className="box" value={card.title} maxLength={60} onChange={(e) => change({ title: e.target.value })} />
                </label>
                <label className="field mt-5">
                  <span className="q">그 아래 작은 글</span>
                  <input className="box" value={card.sub} maxLength={60} onChange={(e) => change({ sub: e.target.value })} />
                </label>
              </>
            ) : (
              <>
                {card.kind === 'info' && (
                  <label className="field mb-5">
                    <span className="q">물음</span>
                    <input className="box" value={s.head} maxLength={80} onChange={(e) => shot(pick, { head: e.target.value })} />
                  </label>
                )}
                <label className="field">
                  <span className="q">
                    {card.kind === 'info' ? '답' : '사진 위의 말'} <small>{card.kind === 'info' ? '' : '비우면 사진만 나와요'}</small>
                  </span>
                  <textarea className="box" rows={3} value={s.line} maxLength={240} onChange={(e) => shot(pick, { line: e.target.value })} />
                </label>
              </>
            )}
            <div className="chips">
              {card.kind !== 'info' && (pick === 0 || s.line) && (
                <button type="button" className="chip" onClick={() => shot(pick, { at: s.at === 'top' ? 'bottom' : 'top' })}>
                  글을 {s.at === 'top' ? '아래로' : '위로'}
                </button>
              )}
              {pick > 0 && (
                <button type="button" className="chip" onClick={() => move(pick, -1)}>
                  앞으로
                </button>
              )}
              {pick < card.shots.length - 1 && (
                <button type="button" className="chip" onClick={() => move(pick, 1)}>
                  뒤로
                </button>
              )}
              {card.shots.length > 2 && (
                <button
                  type="button"
                  className="chip"
                  onClick={() => {
                    change({ shots: card.shots.filter((_, k) => k !== pick) });
                    setPick(-1);
                  }}
                >
                  이 카드 빼기
                </button>
              )}
            </div>
            {card.kind !== 'info' && spare.filter((u) => !card.shots.some((x) => x.url === u)).length > 0 && (
              <>
                <p className="q mt-7">
                  다른 사진으로 <small>누르면 이 카드의 사진이 바뀌어요</small>
                </p>
                <div className="shots">
                  {spare
                    .filter((u) => !card.shots.some((x) => x.url === u))
                    .map((u) => (
                      <button key={u} type="button" className="shot" aria-label="이 사진으로 바꾸기" onClick={() => shot(pick, { url: u, fx: undefined, fy: undefined })}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photoAt(cdnMedia(u), 384) ?? cdnMedia(u)} alt="" loading="lazy" />
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {!done && (
        <section className="after max-w-[820px]" onBlur={store}>
          <label className="q" htmlFor="caption">
            함께 올라갈 글 <small>{card.kind === 'log' ? '강사가 적은 그대로예요' : ''}</small>
          </label>
          <textarea id="caption" className="box caption" rows={9} value={card.caption} maxLength={2200} readOnly={busy === 'ai'} onChange={(e) => change({ caption: e.target.value })} />
          {before !== null && (
            <p className="note mt-3" role="status">
              Gemini가 다듬은 글이에요.{' '}
              <button type="button" className="font-extrabold text-ink underline underline-offset-4" onClick={() => { change({ caption: join(before, hash) }); setBefore(null); setRemoved([]); }}>
                다듬기 전으로
              </button>
            </p>
          )}
          {removed.length > 0 && (
            <p className="note mt-3" role="status">
              <b className="good">적지 않은 사실이 든 문장 {removed.length}개는 뺐어요.</b> {removed.join(' ')}
            </p>
          )}
          {odd.length > 0 && (
            <p className="note mt-3">
              적은 적 없는 말이 있어요. 맞는지 봐 주세요: <b className="text-ink">{odd.join(', ')}</b>
            </p>
          )}
          {before === null && (
            <GeminiHelp label="Gemini로 문장 다듬기" prompt={polishPrompt(known, body)} waiting={busy === 'ai'} onAuto={auto} asked={asked} onAsk={() => setAsked(true)} onReply={take} disabled={Boolean(busy) || !body.trim()} />
          )}
        </section>
      )}
    </div>
  );
}

/** 글과 마지막 줄의 해시태그를 나눈다 — 다듬을 때 해시태그는 건드리지 않는다 */
function split(caption: string): [string, string] {
  const at = caption.lastIndexOf('\n\n#');
  return at < 0 ? [caption, ''] : [caption.slice(0, at), caption.slice(at + 2)];
}
const join = (body: string, hash: string) => [body.trim(), hash].filter(Boolean).join('\n\n');

/** 주인공을 눌러 가운데로 — 카드는 세로라 사진의 일부만 보인다 */
function Spot({ shot, onPick }: { shot: Shot; onPick: (fx: number, fy: number) => void }) {
  const src = cdnMedia(shot.url);
  return (
    <figure className="spot">
      <button
        type="button"
        aria-label="주인공을 누르면 카드 가운데로 와요"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (e.detail) onPick(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoAt(src, 828) ?? src} alt="" />
        {shot.fx !== undefined && <i style={{ left: `${shot.fx * 100}%`, top: `${(shot.fy ?? 0.5) * 100}%` }} />}
      </button>
      <figcaption>주인공을 누르면 카드 가운데로 와요</figcaption>
    </figure>
  );
}
const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
