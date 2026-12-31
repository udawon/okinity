'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { openField, saveField, type OpenedField } from '@/app/admin/screen-actions';
import { cdnMedia } from '@/lib/media';
import { safeAction } from '@/lib/safe-action';
import { screenField, type ScreenField } from '@/lib/screen-fields';
import { uploadMediaFile } from '@/lib/upload-client';
import TourEditor from './TourEditor';
import { SaveStatusBadge, useSaveStatus } from './save-status';

type Picked = { id: string; field: ScreenField; el: HTMLElement; html: string; data: OpenedField | null };

const WIDTH = { pc: 1440, phone: 390 } as const;

/** 손님 화면 안에 잠깐 넣는 모양 — 고칠 수 있는 곳은 점선, 고른 곳은 노란 선 */
const MARKS = `
[data-edit]{outline:2px dashed rgb(255 255 255 / .5);outline-offset:5px;cursor:pointer}
[data-edit]:is(section,article,.hero){outline-offset:-8px}
[data-edit][data-over]{outline:3px solid #ffdf1e}
[data-edit][data-picked]{outline:4px solid #ffdf1e}
html{scroll-behavior:auto!important}
`;

/**
 * 손님 화면을 그대로 띄우고, 누른 칸만 고친다. 화면과 어드민은 같은 주소라 안쪽 문서를 직접 만질 수 있다.
 * 적는 동안 손님 화면의 그 글자가 바로 바뀌어 보이고, 저장하면 저장된 화면을 같은 자리에서 다시 그린다.
 */
export default function ScreenEditor({
  start,
  tours,
  hasFaq
}: {
  start: string;
  tours: { slug: string; name: string; group: string }[];
  hasFaq: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState(start);
  const [device, setDevice] = useState<keyof typeof WIDTH>('pc');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [dead, setDead] = useState(false); // 고칠 수 없는 곳을 눌렀다
  const pickedRef = useRef<Picked | null>(null);
  const dirty = useRef(false);
  const scroll = useRef(0);
  const { status, show, showSaved } = useSaveStatus(7000);

  const doc = () => frame.current?.contentDocument ?? null;

  /** 고르던 곳을 놓는다. 저장하지 않았으면 손님 화면을 원래대로 */
  const drop = useCallback((restore: boolean) => {
    const p = pickedRef.current;
    if (p) {
      if (restore && dirty.current) p.el.innerHTML = p.html;
      p.el.removeAttribute('data-picked');
    }
    dirty.current = false;
    pickedRef.current = null;
    setPicked(null);
  }, []);

  const pick = useCallback(
    async (el: HTMLElement) => {
      const id = el.dataset.edit ?? '';
      const field = screenField(id);
      if (!field) return;
      if (pickedRef.current?.el === el) return;
      if (dirty.current && !window.confirm('저장하지 않은 글이 있어요. 버리고 다른 곳을 고칠까요?')) return;
      drop(true);
      setDead(false);
      el.setAttribute('data-picked', '');
      const next: Picked = { id, field, el, html: el.innerHTML, data: field.kind === 'go' ? {} : null };
      pickedRef.current = next;
      setPicked(next);
      if (field.kind !== 'go') {
        const data = await safeAction(() => openField(id));
        if (pickedRef.current === next) {
          pickedRef.current = { ...next, data };
          setPicked(pickedRef.current);
        }
      }
      requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
    },
    [drop]
  );

  /** 손님 화면이 뜰 때마다 — 표시를 넣고, 누르면 고르기 */
  const attach = useCallback(() => {
    const d = doc();
    const w = frame.current?.contentWindow;
    if (!d?.body || !w) return;
    drop(false);
    const style = d.createElement('style');
    style.textContent = MARKS;
    d.head.append(style);
    setPath(w.location.pathname);
    if (scroll.current) w.scrollTo(0, scroll.current);
    let over: Element | null = null;
    const markAt = (t: EventTarget | null) => (t as Element | null)?.closest?.<HTMLElement>('[data-edit]') ?? null;
    d.addEventListener('pointerover', (e) => {
      const next = markAt(e.target);
      if (next === over) return;
      over?.removeAttribute('data-over');
      next?.setAttribute('data-over', '');
      over = next;
    });
    d.addEventListener(
      'click',
      (e) => {
        const el = markAt(e.target);
        if (el) {
          e.preventDefault();
          e.stopPropagation();
          void pick(el);
          return;
        }
        const link = (e.target as Element | null)?.closest?.('a');
        if (link && (link.target === '_blank' || link.host !== w.location.host)) e.preventDefault();
        else if (!(e.target as Element | null)?.closest?.('a, button, summary, input, select, textarea, label')) setDead(true);
      },
      true
    );
    // 고치는 화면에서 손님 문의가 나가지 않게
    d.addEventListener('submit', (e) => (e.preventDefault(), e.stopPropagation()), true);
    setReady(true);
  }, [drop, pick]);

  // 이미 다 뜬 뒤에 붙으면 load 를 놓친다
  useEffect(() => {
    if (doc()?.readyState === 'complete' && frame.current?.contentWindow?.location.pathname !== 'blank') attach();
  }, [attach]);

  useEffect(() => {
    if (window.innerWidth <= 860) setDevice('phone');
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => dirty.current && e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  function go(next: string) {
    if (dirty.current && !window.confirm('저장하지 않은 글이 있어요. 버리고 옮길까요?')) return;
    drop(false);
    setReady(false);
    scroll.current = 0;
    setPath(next);
    frame.current?.contentWindow?.location.assign(next);
  }

  /** 저장한 뒤 같은 자리에서 다시 그린다 */
  function redraw() {
    const w = frame.current?.contentWindow;
    if (!w) return;
    scroll.current = w.scrollY;
    dirty.current = false;
    setReady(false);
    w.location.reload();
  }

  const width = WIDTH[device];
  const scale = size.w ? Math.min(1, size.w / width) : 1;
  const tour = /^\/ko\/tours\/([\w-]+)$/.exec(path)?.[1] ?? '';

  return (
    <div className="screen">
      <div className="screen-bar">
        <div className="chips !mt-0" role="group" aria-label="고칠 화면">
          <button type="button" className="chip" aria-pressed={path === '/ko'} onClick={() => go('/ko')}>
            홈
          </button>
          <select aria-label="투어" className="chip" data-on={tour ? '' : undefined} value={tour} onChange={(e) => e.target.value && go(`/ko/tours/${e.target.value}`)}>
            <option value="">투어 고르기</option>
            {tours.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
          <button type="button" className="chip" aria-pressed={path === '/ko/about'} onClick={() => go('/ko/about')}>
            소개
          </button>
          {hasFaq && (
            <button type="button" className="chip" aria-pressed={path === '/ko/faq'} onClick={() => go('/ko/faq')}>
              자주 묻는 질문
            </button>
          )}
        </div>
        <div className="chips !mt-0 devices" role="group" aria-label="보는 크기">
          <button type="button" className="chip" aria-pressed={device === 'pc'} onClick={() => setDevice('pc')}>
            PC
          </button>
          <button type="button" className="chip" aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}>
            휴대폰
          </button>
        </div>
      </div>

      <div className="screen-main" data-open={picked ? '' : undefined}>
        <div className="glass" ref={box} data-ready={ready ? '' : undefined}>
          <iframe
            ref={frame}
            src={start}
            title="손님 화면"
            onLoad={attach}
            style={{ width, height: size.h / scale || '100%', transform: `translateX(${Math.max(0, (size.w - width * scale) / 2)}px) scale(${scale})` }}
          />
        </div>

        <aside className="screen-side" ref={panel} tabIndex={-1} aria-live="polite">
          {!picked && (
            <>
              <h2 className="q">고치고 싶은 글이나 사진을 누르세요</h2>
              <p className="note mt-2">{dead ? '방금 누른 곳은 정해진 글이에요. 점선으로 둘러싸인 곳을 눌러 주세요.' : '점선으로 둘러싸인 곳은 모두 고칠 수 있어요.'}</p>
              <div className="mt-4">
                <SaveStatusBadge status={status} />
              </div>
            </>
          )}
          {picked && !picked.data && <p className="q">여는 중…</p>}
          {picked?.data?.error && (
            <>
              <p className="bad font-extrabold">{picked.data.error}</p>
              <button type="button" className="act2 mt-4" onClick={() => drop(true)}>
                닫기
              </button>
            </>
          )}
          {picked?.data && !picked.data.error && (
            <Panel
              key={picked.id}
              picked={picked}
              tours={tours}
              onDirty={() => (dirty.current = true)}
              onClose={() => drop(true)}
              onSaved={(sync) => {
                showSaved('저장했어요.', sync);
                redraw();
              }}
              onError={(m) => show(m, 'err')}
              status={<SaveStatusBadge status={status} />}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

type SaveResult = Awaited<ReturnType<typeof saveField>>;

function Panel({
  picked,
  tours,
  onDirty,
  onClose,
  onSaved,
  onError,
  status
}: {
  picked: Picked;
  tours: { slug: string; name: string }[];
  onDirty: () => void;
  onClose: () => void;
  onSaved: (sync?: SaveResult['sync']) => void;
  onError: (message: string) => void;
  status: React.ReactNode;
}) {
  const { id, field, el, data } = picked;
  // 저장본이 비어 있으면 지금 손님에게 보이는 기본 글에서 시작한다
  const [value, setValue] = useState(() => (field.kind === 'text' ? data?.value || el.innerText.trim() : (data?.value ?? '')));
  const [tour, setTour] = useState(data?.tour ?? '');
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  const [changed, setChanged] = useState(false);

  const touch = () => {
    onDirty();
    setChanged(true);
  };

  /** 손님 화면의 사진을 바로 바꿔 보인다 */
  function showPhoto(url: string) {
    const pic = el.matches('img') ? (el as HTMLImageElement) : el.querySelector('img');
    if (!pic) return;
    pic.closest('picture')?.querySelectorAll('source').forEach((s) => s.remove());
    el.querySelectorAll('img').forEach((i) => {
      i.removeAttribute('srcset');
      i.src = cdnMedia(url);
    });
  }

  async function save() {
    setBusy(true);
    const res = await safeAction(() => saveField(id, value, tour));
    setBusy(false);
    if (res.error) onError(res.error);
    else onSaved(res.sync);
  }

  async function upload(file: File | undefined) {
    if (!file || field.kind !== 'photo') return;
    setPct(0);
    try {
      const res = await uploadMediaFile(file, field.prefix, (r) => setPct(Math.round(r * 100)));
      setValue(res.url);
      touch();
      if (!field.video) showPhoto(res.url);
    } catch (e) {
      onError(e instanceof Error ? e.message : '사진을 올리지 못했어요.');
    }
    setPct(null);
  }

  if (field.kind === 'go')
    return (
      <>
        <h2 className="q">{field.label}</h2>
        <p className="note mt-2">{field.why}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={field.href} className="act">
            고치러 가기
          </Link>
          <button type="button" className="act2 quiet" onClick={onClose}>
            닫기
          </button>
        </div>
      </>
    );

  if (field.kind === 'part')
    return (
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="q">{field.label}</h2>
          <button type="button" className="act2 quiet" onClick={onClose}>
            닫기
          </button>
        </div>
        {/* 글은 적을 때, 사진 순서·빼기·고르기는 단추를 누를 때 바뀐 것으로 본다 */}
        <div className="mt-3" onInput={onDirty} onClick={(e) => (e.target as Element).closest('button') && onDirty()}>
          <TourEditor slug={field.slug} detail={data!.detail!} only={field.part} onSaved={onSaved} />
        </div>
      </div>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {field.kind === 'text' ? (
        <>
          <label className="q" htmlFor="screen-text">
            {field.label}
          </label>
          <textarea
            id="screen-text"
            className="box"
            rows={field.lines ? Math.min(12, Math.max(3, value.split('\n').length + 1)) : 2}
            maxLength={field.max}
            value={value}
            onChange={(e) => {
              const v = field.lines ? e.target.value : e.target.value.replace(/\n/g, ' ');
              setValue(v);
              touch();
              el.innerText = v || ' ';
            }}
          />
        </>
      ) : (
        <>
          <h2 className="q">{field.label}</h2>
          <label className="act2 relative mt-4 cursor-pointer">
            {pct === null ? (changed ? '다른 사진 고르기' : field.video ? '사진이나 영상 고르기' : '사진 고르기') : `올리는 중… ${pct}%`}
            <input
              type="file"
              accept={field.video ? 'image/*,video/*' : 'image/*'}
              className="absolute inset-0 cursor-pointer opacity-0"
              disabled={pct !== null}
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {field.moment && (
            <label className="mt-5 block font-extrabold">
              어떤 투어의 사진인가요?
              <select
                className="box"
                value={tour}
                onChange={(e) => {
                  setTour(e.target.value);
                  touch();
                }}
              >
                <option value="">지금 그대로</option>
                {tours.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* 투어 띠에는 되돌릴 처음 사진이 없다(자리만 잡아 둔 그림) */}
          {value && (field.moment || field.key === 'hero') && (
            <button
              type="button"
              className="act2 quiet mt-4"
              onClick={() => {
                setValue('');
                touch();
              }}
            >
              처음 사진으로 되돌리기
            </button>
          )}
          {field.key.startsWith('tour:') && <TourPhotosLink slug={field.key.slice(5)} />}
          {field.key === 'gallery' && (
            <p className="note mt-4">
              사진을 더 넣거나 빼고 순서를 바꾸는 일은{' '}
              <Link href="/admin/content#gallery" className="font-extrabold text-ink underline underline-offset-4">
                갤러리
              </Link>
              에서 해요.
            </p>
          )}
        </>
      )}
      {field.note && <p className="note mt-3">{field.note}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="submit" className="act" disabled={busy || !changed || pct !== null}>
          {busy ? '저장 중…' : '저장하기'}
        </button>
        <button type="button" className="act2 quiet" onClick={onClose} disabled={busy}>
          {changed ? '그만두기' : '닫기'}
        </button>
      </div>
      <div className="mt-3">{status}</div>
    </form>
  );
}

function TourPhotosLink({ slug }: { slug: string }) {
  return (
    <p className="note mt-4">
      사진을 더 넣거나 빼고 순서를 바꾸는 일은{' '}
      <Link href={`/admin/tours/${slug}`} className="font-extrabold text-ink underline underline-offset-4">
        투어 상세
      </Link>
      에서 해요.
    </p>
  );
}
