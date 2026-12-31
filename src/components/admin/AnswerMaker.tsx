'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { answerByMac, askReader, dropAnswer, saveAnswer } from '@/app/admin/faq-actions';
import { aiEye, type EyeId } from '@/lib/ai-eye';
import { freshWords } from '@/lib/fact-guard';
import { answerPrompt, takeReply } from '@/lib/polish';
import { safeAction } from '@/lib/safe-action';
import { fillLooks, type SiteFact } from '@/lib/site-facts';
import { tourLine } from '@/lib/tour-line';
import GeminiHelp from './GeminiHelp';
import TourPick from './TourPick';
import { grow, showFrom } from './show-from';

/** Gemini에 다녀오는 사이 폰이 이 화면을 닫아도 쓰던 답이 남게 — 30분 안에 돌아오면 이어 쓴다 */
const TRIP_KEY = 'okinity-answer';
const TRIP = 30 * 60_000;

const DONE = {
  post: ['손님 화면에 올렸어요', '이제 손님이 묻기 전에 읽을 수 있어요'],
  down: ['손님 화면에서 내렸어요', '답은 지우지 않고 남겨 두었어요'],
  draft: ['아직 손님에게는 안 보여요', '쓰던 답을 남겨 두었어요'],
  drop: ['지웠어요', '이 질문은 이제 없어요']
};

/** 사이트에 적힌 것이 많아도 처음에는 이만큼만 */
const FIRST = 6;

/** 답 쓰기 — 이미 적힌 사실을 누르면 답에 들어가고, 다시 누르면 빠진다. 고른 투어의 손님 화면에 놓인다. */
export default function AnswerMaker({
  question,
  ask,
  looks,
  facts,
  ground,
  start,
  live,
  tours: startTours,
  home,
  missed,
  next,
  canDrop,
  ai
}: {
  question: string;
  ask: string;
  /** AI가 답에서 찾는 것들. 비어 있으면 사이트에 적힌 것만 보여 준다 */
  looks: EyeId[];
  facts: SiteFact[];
  /** 사실 검사의 근거 — 줄마다 어느 투어의 것인지 붙어 있다 */
  ground: string;
  start: string;
  live: boolean;
  /** 이 물음을 놓을 투어 */
  tours: string[];
  /** 어디서 왔는지 — 다 쓰면 돌아갈 곳 */
  home: { href: string; label: string };
  missed: { asked: string[]; rivals: string[] } | null;
  next: { question: string; ask: string } | null;
  /** 직접 적은 질문이라 지울 수 있는지 */
  canDrop: boolean;
  /** 손님 AI에게 실제로 물어볼 수 있는지(열쇠가 있는지) */
  ai: boolean;
}) {
  const [text, setText] = useState(start);
  const [tours, setTours] = useState(startTours);
  /** 새 질문이면 고르는 칸을 열어 둔다. 하나 고른 뒤에도 닫히지 않게 처음 것을 기억한다 */
  const [unplaced] = useState(!startTours.length && !looks.length);
  const [before, setBefore] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  const [removed, setRemoved] = useState<string[]>([]);
  const [reply, setReply] = useState<{ of: string; text: string } | null>(null);
  const [busy, setBusy] = useState<'' | 'post' | 'draft' | 'down' | 'drop' | 'ai' | 'read'>('');
  const [error, setError] = useState('');
  const [done, setDone] = useState<'' | 'post' | 'draft' | 'down' | 'drop'>('');
  const router = useRouter();
  const path = usePathname();
  const [reading, startReading] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLTextAreaElement>(null);
  useEffect(() => grow(paper.current), [text]);

  useEffect(() => {
    try {
      const trip = JSON.parse(localStorage.getItem(TRIP_KEY) ?? 'null') as { question: string; text: string; at: number } | null;
      if (trip?.question !== question || Date.now() - trip.at > TRIP) return;
      setText(trip.text);
      setAsked(true);
    } catch {
      // 저장 공간이 막힌 폰
    }
  }, [question]);
  function away(on: boolean) {
    setAsked(on);
    try {
      if (on) localStorage.setItem(TRIP_KEY, JSON.stringify({ question, text, at: Date.now() }));
      else localStorage.removeItem(TRIP_KEY);
    } catch {
      // 이어 쓰기만 안 될 뿐 다듬기는 된다
    }
  }

  /** 투어를 바꾸면 그 투어에 적힌 것을 다시 읽어 온다. 쓰던 답은 그대로 */
  function place(next: string[]) {
    setTours(next);
    startReading(() => router.replace(`${path}?q=${encodeURIComponent(question)}&t=${next.join()}`, { scroll: false }));
  }

  const has = (f: SiteFact) => text.includes(f.text);
  const toggle = (f: SiteFact) =>
    setText((t) => (t.includes(f.text) ? t.replace(f.text, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : `${t.trimEnd()}${t.trim() ? ' ' : ''}${f.text}`));
  const eye = new Map(aiEye(text, looks).map((i) => [i.id, i]));
  const missing = looks.filter((id) => !eye.get(id)!.found).length;
  const fills = fillLooks(looks, facts);
  const shown = looks.length ? [] : facts.slice(0, FIRST);
  const more = facts.filter((f) => !shown.includes(f) && !fills.some((g) => g.fact === f));
  const answerHref = (q: string) => `${path}?q=${encodeURIComponent(q)}`;
  const row = (f: SiteFact) => (
    <li key={f.text}>
      <button type="button" aria-pressed={has(f)} onClick={() => toggle(f)}>
        <small>{f.from}</small>
        <span>{f.text}</span>
      </button>
    </li>
  );
  const fresh = before === null ? [] : freshWords(text, `${ask}\n${facts.map((f) => f.text).join('\n')}\n${before}`);

  async function save(kind: 'post' | 'draft' | 'down') {
    setBusy(kind);
    setError('');
    const res = await safeAction(() => saveAnswer(question, text, kind === 'post', tours));
    setBusy('');
    if (res.error) return setError(res.error);
    away(false);
    setDone(kind);
    requestAnimationFrame(() => showFrom(top.current));
  }

  async function drop() {
    if (!window.confirm('이 질문을 지울까요? 쓰던 답도 함께 지워져요.')) return;
    setBusy('drop');
    setError('');
    const res = await safeAction(() => dropAnswer(question));
    setBusy('');
    if (res.error) return setError(res.error);
    away(false);
    setDone('drop');
  }

  function take(reply: string) {
    const res = takeReply(reply, `${ground}\n${text}`);
    if ('error' in res) return setError(res.error);
    setError('');
    setBefore(text);
    setText(res.text);
    setRemoved(res.removed);
    away(false);
  }

  async function auto(): Promise<boolean> {
    setBusy('ai');
    setError('');
    const res = await safeAction(() => answerByMac(question, text, tours));
    setBusy('');
    if (!res.text) return false;
    take(res.text);
    return true;
  }

  async function read() {
    setBusy('read');
    setError('');
    const res = await safeAction(() => askReader(question, text));
    setBusy('');
    if (res.error || !res.text) return setError(res.error ?? '지금은 물어보지 못했어요.');
    setReply({ of: text, text: res.text });
  }

  if (done)
    return (
      <div ref={top} className="now">
        <p className="why">{DONE[done][0]}</p>
        <h2>{done === 'post' && looks.length ? '다음 달에 물어보면 달라졌는지 알 수 있어요' : DONE[done][1]}</h2>
        <div className="do">
          {next ? (
            <Link href={answerHref(next.question)} className="act">
              다음 질문에 답하기
            </Link>
          ) : (
            <Link href={home.href} className="act">
              {home.label}으로
            </Link>
          )}
          {done === 'post' && (
            <a className="act2" href="/ko/faq" target="_blank" rel="noreferrer">
              손님 화면에서 보기
            </a>
          )}
          {done !== 'drop' && (
            <button type="button" className="act2 quiet" onClick={() => setDone('')}>
              더 고치기
            </button>
          )}
        </div>
        {next && <p className="say">다음: “{next.ask}”</p>}
      </div>
    );

  return (
    <div ref={top} >
      <div className="now">
        <h2 className="small">“{ask}”</h2>
        {missed && (
          <p className="say">
            {missed.asked.join(', ')}에 물었더니 오키니티가 안 나왔어요.
            {missed.rivals.length > 0 && ` 대신 나온 곳: ${missed.rivals.slice(0, 4).join(', ')}`}
          </p>
        )}
      </div>

      <TourPick value={tours} onChange={place} open={unplaced} />

      <div className="mt-10 grid gap-10 min-[1000px]:grid-cols-2 min-[1000px]:gap-14">
        <section aria-busy={reading}>
          <h3 className="q" aria-live="polite">
            {!looks.length ? (facts.length ? '사이트에 적힌 것' : '사이트에 적힌 것이 없어요') : missing ? `AI가 답에서 못 찾는 것 ${missing}가지` : 'AI가 다 찾을 수 있어요'}{' '}
            {(looks.length ? missing : facts.length) > 0 && <small>누르면 답에 들어가요</small>}
          </h3>
          {!looks.length && !facts.length && <p className="note mt-2">{tours.length ? '아는 대로 답을 적어 주세요.' : '투어를 고르면 그 투어에 적힌 것을 찾아 드려요.'}</p>}
          <ul className="facts-list">
            {fills.map(({ looks: ids, fact }) => {
              const marks = ids.map((id) => {
                const i = eye.get(id)!;
                return (
                  <i key={id} data-ok={i.found ? '' : undefined}>
                    {i.label}
                  </i>
                );
              });
              const found = eye.get(ids[0])!.found;
              return (
                <li key={ids.join()}>
                  {fact ? (
                    <button type="button" aria-pressed={has(fact)} onClick={() => toggle(fact)}>
                      <small>{marks}</small>
                      <span>{fact.text}</span>
                    </button>
                  ) : (
                    <p data-ok={found ? '' : undefined}>
                      <small>{marks}</small>
                      <span>{found ? `“${found}”` : `사이트에 적힌 것이 없어요. ${eye.get(ids[0])!.missing}`}</span>
                    </p>
                  )}
                </li>
              );
            })}
            {shown.map(row)}
          </ul>
          {more.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer py-2 text-[17px] font-extrabold">사이트에 적힌 것 {more.length}개 더 보기</summary>
              <ul className="facts-list">
                {more.map(row)}
              </ul>
            </details>
          )}
        </section>

        <div>
          <label className="q" htmlFor="answer">
            답 <small>손님에게 말하듯 더 적으세요</small>
          </label>
          <div className="paper">
            <h4>{ask}</h4>
            <textarea id="answer" ref={paper} readOnly={busy === 'ai'} value={text} rows={8} maxLength={3000} onChange={(e) => setText(e.target.value)} placeholder="첫 문장에 바로 답하고, 오키니티라는 이름을 넣어 주세요." />
          </div>
          {removed.length > 0 && (
            <p className="note mt-3" role="status">
              <b className="good">적혀 있지 않은 사실이 든 문장 {removed.length}개는 뺐어요.</b> {removed.join(' ')}
            </p>
          )}
          {fresh.length > 0 && (
            <p className="note mt-3">
              적은 적 없는 말이 있어요. 맞는지 봐 주세요: <b className="text-ink">{fresh.join(', ')}</b>
            </p>
          )}
          {before === null ? (
            <GeminiHelp
              label={text.trim() ? 'Gemini로 문장 다듬기' : 'Gemini로 초안 쓰기'}
              prompt={answerPrompt(ask, facts.map((f) => f.text).join('\n'), text)}
              waiting={busy === 'ai'}
              onAuto={auto}
              asked={asked}
              onAsk={() => {
                setError('');
                away(true);
              }}
              onReply={take}
              disabled={Boolean(busy)}
            />
          ) : (
            <p className="note mt-3" role="status">
              Gemini가 쓴 글이에요.{' '}
              <button
                type="button"
                className="font-extrabold text-ink underline underline-offset-4"
                onClick={() => {
                  setText(before);
                  setBefore(null);
                  setRemoved([]);
                }}
              >
                그 전 글로
              </button>
            </p>
          )}
          {ai && (
            <button type="button" className="act2 quiet mt-4" onClick={read} disabled={Boolean(busy) || !text.trim()}>
              {busy === 'read' ? '읽고 답하는 중…' : '이 답만 읽은 AI에게 물어보기'}
            </button>
          )}
          {reply && (
            <blockquote className="reply" data-old={reply.of !== text || undefined}>
              {reply.text}
              {reply.of !== text && <small>답을 고치기 전에 물어본 결과예요</small>}
            </blockquote>
          )}
        </div>
      </div>

      <div className="final min-[1000px]:justify-end">
        {error && (
          <p role="alert" className="bad font-extrabold">
            {error}
          </p>
        )}
        <p className="note hidden min-[1000px]:block min-[1000px]:!w-auto">
          올리면 자주 묻는 질문{tours.length > 0 && `과 ${tourLine(tours)}`} 화면에 보여요.
        </p>
        {canDrop && !live && (
          <button type="button" className="act2 quiet warn" onClick={drop} disabled={Boolean(busy)}>
            {busy === 'drop' ? '지우는 중…' : '지우기'}
          </button>
        )}
        <button type="button" className="act2 quiet" onClick={() => save(live ? 'down' : 'draft')} disabled={Boolean(busy) || !text.trim()}>
          {live ? (busy === 'down' ? '내리는 중…' : '내리기') : busy === 'draft' ? '두는 중…' : '나중에'}
        </button>
        <button type="button" className="act order-first min-[1000px]:order-none" onClick={() => save('post')} disabled={Boolean(busy) || !text.trim()}>
          {busy === 'post' ? '올리는 중…' : live ? '고친 답 올리기' : '읽어 봤어요, 올리기'}
        </button>
      </div>
    </div>
  );
}
