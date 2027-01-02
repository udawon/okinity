'use client';

import { useEffect, useRef, useState } from 'react';
import { polishByMac, saveLog } from '@/app/admin/log-actions';
import { LOG_LOOKS } from '@/lib/ai-eye';
import type { RecentTour } from '@/lib/admin-next';
import { koDateLabel } from '@/lib/blog';
import { freshWords } from '@/lib/fact-guard';
import { polishPrompt, takeReply } from '@/lib/polish';
import { safeAction } from '@/lib/safe-action';
import { TOUR_CATALOG, getTourCatalogEntry } from '@/lib/tour';
import { LOG_MET, LOG_PLACES, LOG_SIGHTS, LOG_WAVES, emptyLog, logSource, logText, logTitle, sentPhotos, type TourLog } from '@/lib/tour-log';
import { uploadMediaFile } from '@/lib/upload-client';
import AiEye from './AiEye';
import GeminiHelp from './GeminiHelp';
import { grow, showFrom } from './show-from';

type Shot = {
  key: string;
  kind: 'image' | 'video';
  /** 올리기 전에도 바로 보이게 — 폰 안의 사진 주소 */
  preview: string;
  url: string;
  poster?: string;
  ratio: number;
  failed?: boolean;
  file?: File;
};
/** 읽는 화면에서 쓰던 것. askedAt: Gemini를 열어 둔 때(다녀오는 중이 아니면 0) */
type Page = { title: string; text: string; before: string | null; askedAt: number };
type Draft = { id: string; log: TourLog; shots: Shot[]; page?: Page };

const TRIP = 30 * 60_000; // 이 안에 돌아오면 Gemini에 다녀온 것으로 보고 보던 화면을 바로 연다

const KEEP = 'okinity-log'; // 쓰던 기록 — 폰이 꺼지거나 화면을 닫아도 이어 쓴다
const newId = () => `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6) || 'a'}`;

function readKept(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as Draft | null;
    return d?.log && Array.isArray(d.shots) ? d : null;
  } catch {
    return null;
  }
}
function keep(d: Draft | null) {
  try {
    if (!d) localStorage.removeItem(KEEP);
    else localStorage.setItem(KEEP, JSON.stringify({ ...d, shots: d.shots.filter((s) => s.url).map((s) => ({ ...s, preview: s.poster ?? s.url, file: undefined })) }));
  } catch {
    // 저장 공간이 막힌 폰 — 이어 쓰기만 안 될 뿐 기록은 된다
  }
}

/**
 * 투어 기록 남기기 — 한 화면에서 고르고, 다음 화면에서 읽고, 올린다.
 * 사진은 고르는 즉시 뒤에서 올라가므로 나머지를 고르는 동안 기다리지 않는다.
 */
export default function LogMaker({
  today,
  start,
  fixed,
  tours
}: {
  today: string;
  start: { date: string; slug: string };
  /** 첫 화면에서 투어를 정해 들어왔는지 */
  fixed: boolean;
  tours: RecentTour[];
}) {
  const [id, setId] = useState(newId);
  const [log, setLog] = useState<TourLog>(() => emptyLog(start.date, start.slug));
  const [shots, setShots] = useState<Shot[]>([]);
  const [kept, setKept] = useState<Draft | null>(null);
  const [allTours, setAllTours] = useState(!start.slug);
  const [step, setStep] = useState<'pick' | 'read' | 'done'>('pick');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [removed, setRemoved] = useState<string[]>([]);
  /** 다듬기 직전의 글 — 그 뒤에 새로 생긴 말을 짚어 주고, 되돌릴 수 있게 한다 */
  const [before, setBefore] = useState<string | null>(null);
  const [askedAt, setAskedAt] = useState(0);
  const [busy, setBusy] = useState<'' | 'post' | 'draft' | 'ai'>('');
  const [error, setError] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const sent = useRef(new Map<string, { url: string; poster?: string }>());
  const top = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLTextAreaElement>(null);
  useEffect(() => grow(paper.current), [text, step]);

  useEffect(() => {
    const d = readKept();
    if (!d) return;
    if (d.page?.askedAt && Date.now() - d.page.askedAt < TRIP) resume(d);
    else if (d.shots.length || d.log.words || d.log.met.length) setKept(d);
  }, []);
  useEffect(() => {
    if (step === 'done') return keep(null);
    const page = step === 'read' ? { title, text, before, askedAt } : undefined;
    if (page || shots.length || log.words || log.met.length || log.places.length) keep({ id, log, shots, page });
  }, [id, log, shots, step, title, text, before, askedAt]);

  /** 쓰다 만 기록을 그 화면 그대로 다시 연다 */
  function resume(d: Draft) {
    setId(d.id);
    setLog(d.log);
    setShots(d.shots);
    setKept(null);
    if (!d.page) return;
    setTitle(d.page.title);
    setText(d.page.text);
    setBefore(d.page.before);
    setAskedAt(d.page.askedAt);
    setStep('read');
  }

  const set = (p: Partial<TourLog>) => setLog((l) => ({ ...l, ...p }));
  const patchShot = (key: string, p: Partial<Shot>) => setShots((all) => all.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const go = (next: typeof step) => {
    setStep(next);
    setError('');
    requestAnimationFrame(() => showFrom(top.current));
  };

  function send(shot: Shot) {
    if (!shot.file) return;
    patchShot(shot.key, { failed: false, ratio: 0 });
    // 배 위 인터넷은 약하다 — 한 장씩 차례로
    queue.current = queue.current.then(async () => {
      try {
        const res = await uploadMediaFile(shot.file!, 'blog', (r, s) =>
          patchShot(shot.key, { ratio: shot.kind === 'video' ? (s === 'compress' ? r * 0.5 : 0.5 + r * 0.5) : r })
        );
        sent.current.set(shot.key, res);
        patchShot(shot.key, { url: res.url, poster: res.poster, ratio: 1 });
      } catch (e) {
        patchShot(shot.key, { failed: true });
        setError(e instanceof Error ? e.message : '사진을 올리지 못했어요.');
      }
    });
  }

  function addFiles(files: FileList | null) {
    const next = [...(files ?? [])].map(
      (file): Shot => ({
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        kind: file.type.startsWith('video/') ? 'video' : 'image',
        preview: URL.createObjectURL(file),
        url: '',
        ratio: 0,
        file
      })
    );
    setError('');
    setShots((all) => [...all, ...next]);
    next.forEach(send);
  }

  const waiting = shots.filter((s) => !s.url && !s.failed).length;
  const failed = shots.filter((s) => s.failed);

  function read() {
    setTitle(logTitle(log));
    setText(logText(log));
    setRemoved([]);
    setBefore(null);
    setAskedAt(0);
    go('read');
  }

  async function save(published: boolean) {
    setBusy(published ? 'post' : 'draft');
    setError('');
    // 마저 올라가기를 기다린다 — 기다리는 사이 "다시 올리기"를 눌러 늘었으면 그것까지
    let last: Promise<unknown> | undefined;
    while (last !== queue.current) await (last = queue.current);
    const photos = sentPhotos(shots, sent.current);
    // 기다리던 사진이 끝내 못 올라갔으면 멈춘다. 그 사진을 빼고 올릴지는 본인이 정한다(다시 누르면 빼고 올라간다)
    if (photos.length < shots.length - failed.length) return setBusy('');
    const res = await safeAction(() => saveLog(id, { ...log, photos }, title, text, published));
    setBusy('');
    if (res.error) return setError(res.error);
    go('done');
    setSavedAs(published);
  }
  const [savedAs, setSavedAs] = useState(true);

  // 고른 것과 적은 말, 그리고 본인이 고쳐 적은 글까지가 우리가 아는 사실이다
  const picked = `${logSource(log)}\n${log.words}`;
  const known = `${picked}\n${before ?? text}`;

  function take(reply: string) {
    const res = takeReply(reply, `${picked}\n${text}`, log.words);
    if ('error' in res) return setError(res.error);
    setError('');
    setBefore(text);
    setText(res.text);
    setRemoved(res.removed);
    setAskedAt(0);
    requestAnimationFrame(() => showFrom(top.current));
  }
  async function auto(): Promise<boolean> {
    setBusy('ai');
    setError('');
    const res = await safeAction(() => polishByMac(log, text));
    setBusy('');
    if (!res.text) return false;
    take(res.text);
    return true;
  }
  function undo() {
    setText(before ?? text);
    setBefore(null);
    setRemoved([]);
  }

  const tourName = getTourCatalogEntry(log.slug)?.name;

  if (step === 'done')
    return (
      <div ref={top} className="now">
        <p className="why">{savedAs ? '올렸어요' : '아직 손님에게는 안 보여요'}</p>
        <h2>{savedAs ? '수고하셨어요!' : '나중에 올릴 글로 두었어요'}</h2>
        <p className="facts">
          <span>{title}</span>
        </p>
        <div className="do">
          <a className="act" href={savedAs ? `/ko/blog/${id}` : `/admin/blog/${id}`} target={savedAs ? '_blank' : undefined} rel="noreferrer">
            {savedAs ? '손님 화면에서 보기' : '이어서 고치기'}
          </a>
          <button
            type="button"
            className="act2"
            onClick={() => {
              setId(newId());
              setShots([]);
              setLog(emptyLog(today));
              setAllTours(true);
              go('pick');
            }}
          >
            하나 더 남기기
          </button>
        </div>
      </div>
    );

  if (step === 'read') {
    const fresh = before === null ? [] : freshWords(text, known);
    return (
      <div ref={top} className="grid max-w-[1000px] gap-8 min-[900px]:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <h2 className="q">
            이렇게 올라가요 <small>고칠 곳은 바로 고치세요</small>
          </h2>
          <div className="paper">
            <input aria-label="제목" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목" maxLength={120} />
            <p>
              {koDateLabel(log.date)} · {tourName} · 포뇨강사
            </p>
            <textarea aria-label="글" value={text} onChange={(e) => setText(e.target.value)} ref={paper} readOnly={busy === 'ai'} />
            <div className="strip">
              {shots.map((s) => (
                <Thumb key={s.key} shot={s} />
              ))}
            </div>
          </div>
          {before !== null && (
            <p className="note mt-3" role="status">
              Gemini가 다듬은 글이에요.{' '}
              <button type="button" className="font-extrabold text-ink underline underline-offset-4" onClick={undo}>
                다듬기 전으로
              </button>
            </p>
          )}
          {removed.length > 0 && (
            <p className="note mt-3" role="status">
              <b className="good">적지 않은 사실이 든 문장 {removed.length}개는 뺐어요.</b> {removed.join(' ')}
            </p>
          )}
          {fresh.length > 0 && (
            <p className="note mt-3">
              적은 적 없는 말이 있어요. 맞는지 봐 주세요: <b className="text-ink">{fresh.join(', ')}</b>
            </p>
          )}
          {before === null && (
            <GeminiHelp
              label="Gemini로 문장 다듬기"
              prompt={polishPrompt(picked, text)}
              waiting={busy === 'ai'}
              onAuto={auto}
              asked={askedAt > 0}
              onAsk={() => {
                setError('');
                setAskedAt(Date.now());
              }}
              onReply={take}
              disabled={Boolean(busy) || !text.trim()}
            />
          )}
        </div>
        <div className="min-[900px]:col-start-2 min-[900px]:row-span-2 min-[900px]:row-start-1">
          <AiEye text={`${title}\n${tourName ?? ''}\n${text}`} looks={LOG_LOOKS} />
          <button type="button" className="act2 quiet mt-4" onClick={() => go('pick')}>
            돌아가서 더 고르기
          </button>
        </div>
        <div className="final !mt-0 self-start">
          {error && (
            <p role="alert" className="bad mb-3 font-extrabold">
              {error}
            </p>
          )}
          {failed.length > 0 && (
            <p className="note mb-3">
              못 올린 사진 {failed.length}장은 빠져요.{' '}
              <button type="button" className="font-extrabold text-ink underline underline-offset-4" onClick={() => failed.forEach(send)}>
                다시 올리기
              </button>
            </p>
          )}
          <button type="button" className="act" onClick={() => save(true)} disabled={Boolean(busy) || !title.trim()}>
            {busy === 'post' ? (waiting ? `사진 ${waiting}장 마저 올리는 중…` : '올리는 중…') : '읽어 봤어요, 올리기'}
          </button>
          <button type="button" className="act2 quiet" onClick={() => save(false)} disabled={Boolean(busy) || !title.trim()}>
            {busy === 'draft' ? '두는 중…' : '나중에'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={top} className="log max-w-[820px]">
      {kept && (
        <div className="mb-8 flex flex-wrap items-center gap-3 border-l-4 border-brand pl-4">
          <p className="flex-1 basis-60">
            <b>쓰다 만 기록이 있어요.</b> {logTitle(kept.log) || koDateLabel(kept.log.date)}
            {kept.shots.length > 0 && ` · 사진 ${kept.shots.length}장`}
          </p>
          <button
            type="button"
            className="act2"
            onClick={() => resume(kept)}
          >
            이어 쓰기
          </button>
          <button type="button" className="act2 quiet" onClick={() => setKept(null)}>
            새로
          </button>
        </div>
      )}

      <section>
        {shots.length === 0 ? (
          <label className="act big">
            사진 고르기
            <input type="file" accept="image/*,video/*" multiple onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          </label>
        ) : (
          <>
            <h2 className="q">
              사진 {shots.length}장{' '}
              <small role="status">
                {waiting ? `올리는 중 ${shots.length - waiting - failed.length}/${shots.length}. 기다리지 말고 아래를 고르세요` : failed.length ? '' : '다 올라갔어요'}
              </small>
            </h2>
            <div className="shots">
              {shots.map((s, i) => (
                <Thumb
                  key={s.key}
                  shot={s}
                  first={i === 0}
                  onFirst={() => setShots((all) => [s, ...all.filter((x) => x.key !== s.key)])}
                  onRemove={() => setShots((all) => all.filter((x) => x.key !== s.key))}
                  onRetry={() => send(s)}
                />
              ))}
              <label className="add">
                더 고르기
                <input type="file" accept="image/*,video/*" multiple onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
              </label>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="bad mt-3 font-extrabold">
            {error}
          </p>
        )}
      </section>

      <section>
        <h2 className="q">어떤 투어였나요?</h2>
        <div className="chips">
          {tours.map((t) => (
            <Chip
              key={`${t.date}${t.slug}`}
              on={!allTours && log.date === t.date && log.slug === t.slug}
              onClick={() => {
                setAllTours(false);
                set({ date: t.date, slug: t.slug });
              }}
            >
              {dayWord(t.date, today)} {getTourCatalogEntry(t.slug)?.name}
            </Chip>
          ))}
          {fixed && tourName && !tours.some((t) => t.date === start.date && t.slug === start.slug) && (
            <Chip on={!allTours && log.slug === start.slug && log.date === start.date} onClick={() => { setAllTours(false); set(start); }}>
              {dayWord(start.date, today)} {getTourCatalogEntry(start.slug)?.name}
            </Chip>
          )}
          {(tours.length > 0 || fixed) && (
            <Chip on={allTours} onClick={() => setAllTours(true)}>
              다른 투어
            </Chip>
          )}
        </div>
        {allTours && (
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px]">
            <select aria-label="투어" className="box !mt-0" value={log.slug} onChange={(e) => set({ slug: e.target.value })}>
              <option value="">투어 고르기</option>
              {TOUR_CATALOG.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
            <input aria-label="날짜" type="date" className="box !mt-0" max={today} value={log.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
          </div>
        )}
      </section>

      <Pick title="어디서 했나요?" options={LOG_PLACES} value={log.places} onChange={(places) => set({ places })} other="다른 곳" />

      <section>
        <h2 className="q">
          바다는 어땠나요? <small>아는 것만</small>
        </h2>
        <p className="mt-4 font-extrabold">파도</p>
        <div className="chips !mt-2">
          {LOG_WAVES.map((w) => (
            <Chip key={w} on={log.wave === w} onClick={() => set({ wave: log.wave === w ? '' : w })}>
              {w}
            </Chip>
          ))}
        </div>
        <p className="mt-4 font-extrabold">시야</p>
        <div className="chips tight !mt-2">
          {LOG_SIGHTS.map((m) => (
            <Chip key={m} on={log.sight === m} onClick={() => set({ sight: log.sight === m ? null : m })}>
              {m}m
            </Chip>
          ))}
        </div>
        <label className="mt-4 flex items-center gap-3 font-extrabold">
          수온
          <input
            type="number"
            inputMode="decimal"
            min={10}
            max={40}
            className="box !mt-0 !w-28"
            value={log.temp ?? ''}
            onChange={(e) => set({ temp: e.target.value === '' ? null : Number(e.target.value) })}
          />
          도
        </label>
      </section>

      <Pick title="무엇을 만났나요?" options={LOG_MET} value={log.met} onChange={(met) => set({ met })} other="다른 것" />

      <section>
        <label className="q" htmlFor="words">
          하고 싶은 말 <small>한두 마디면 돼요. 적은 그대로 실려요</small>
        </label>
        <textarea id="words" className="box" rows={4} value={log.words} onChange={(e) => set({ words: e.target.value })} placeholder="예) 물을 무서워하던 분이 마지막엔 먼저 들어가셨어요." />
      </section>

      {shots.length > 0 && (
        <section>
          <h2 className="q">사진을 SNS에도 써도 되나요?</h2>
          <div className="chips">
            <Chip on={log.snsOk} onClick={() => set({ snsOk: !log.snsOk })}>
              손님이 써도 된다고 하셨어요
            </Chip>
          </div>
          <p className="note mt-3">누르면 이 기록으로 카드뉴스 초안이 생겨요. 안 누르면 사진은 블로그에만 올라가요.</p>
        </section>
      )}

      {/* 사진을 고르기 전에는 노란 단추가 "사진 고르기" 하나뿐이게 */}
      <div className="final" data-idle={shots.length ? undefined : ''}>
        <button type="button" className={shots.length ? 'act' : 'act2'} onClick={read} disabled={!log.slug}>
          글 보기
        </button>
        {!log.slug && <p className="note">어떤 투어였는지만 고르면 돼요.</p>}
      </div>
    </div>
  );
}

function dayWord(date: string, today: string): string {
  const gap = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
  return gap === 0 ? '오늘' : gap === 1 ? '어제' : `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

/** 여러 개 고르기 + 목록에 없으면 직접 적기 */
function Pick({
  title,
  options,
  value,
  onChange,
  other
}: {
  title: string;
  options: readonly string[];
  value: string[];
  onChange: (v: string[]) => void;
  other: string;
}) {
  const [typing, setTyping] = useState(false);
  const [word, setWord] = useState('');
  const own = value.filter((v) => !options.includes(v));
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const add = () => {
    const words = word.split(',').map((w) => w.trim().slice(0, 30)).filter((w) => w && !value.includes(w));
    if (words.length) onChange([...value, ...words].slice(0, 12));
    setWord('');
    setTyping(false);
  };
  return (
    <section>
      <h2 className="q">
        {title} <small>여러 개 골라도 돼요</small>
      </h2>
      <div className="chips">
        {[...options, ...own].map((o) => (
          <Chip key={o} on={value.includes(o)} onClick={() => toggle(o)}>
            {o}
          </Chip>
        ))}
        {!typing && (
          <Chip on={false} onClick={() => setTyping(true)}>
            + {other}
          </Chip>
        )}
      </div>
      {typing && (
        <div className="mt-3 flex gap-2">
          <input
            autoFocus
            aria-label={other}
            className="box !mt-0"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                add();
              }
            }}
          />
          <button type="button" className="act2" onClick={add}>
            넣기
          </button>
        </div>
      )}
    </section>
  );
}

function Thumb({
  shot,
  first,
  onFirst,
  onRemove,
  onRetry
}: {
  shot: Shot;
  first?: boolean;
  onFirst?: () => void;
  onRemove?: () => void;
  onRetry?: () => void;
}) {
  return (
    <figure className="shot" data-wait={!shot.url && !shot.failed ? '' : undefined}>
      {shot.kind === 'video' && !shot.poster ? (
        <video src={shot.preview} muted playsInline preload="metadata" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shot.poster ?? shot.preview} alt="" />
      )}
      {!shot.url && !shot.failed && <span className="bar" style={{ transform: `scaleX(${Math.max(0.04, shot.ratio)})` }} />}
      {shot.failed && (
        <button type="button" className="again" onClick={onRetry}>
          다시 올리기
        </button>
      )}
      {onRemove && (
        <button type="button" className="off" onClick={onRemove} aria-label="이 사진 빼기">
          ×
        </button>
      )}
      {onFirst && (
        <button type="button" className="lead" onClick={onFirst} disabled={first}>
          {first ? '대표' : '대표로'}
        </button>
      )}
    </figure>
  );
}
