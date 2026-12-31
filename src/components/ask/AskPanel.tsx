'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from '@/i18n/routing';
import { matchAsk, suggestAsks, type AskItem } from '@/lib/ask-match';
import { getTourCatalogEntry } from '@/lib/tour';
import Icon from '@/components/tour/icons';
import Whale, { type WhaleMood } from './Whale';

type Line = {
  me?: boolean;
  /** 어느 물음의 답인지 — 엉뚱한 것을 찾았으면 손님이 바로 알아본다 */
  title?: string;
  text: string;
  links?: { href: string; label: string }[];
  asks?: string[];
  kakao?: boolean;
};

/** 찾는 척이 아니라, 물음과 답이 한꺼번에 튀어나오지 않게 두는 틈 */
const THINK_MS = 550;
const NOT_THESE = '여기 없어요';
const HELLO: Line = { text: '안녕하세요! 궁금한 걸 편하게 적어 주세요. 제가 모르는 건 포뇨강사에게 이어 드릴게요.' };
const UNKNOWN: Line = { text: '그건 제가 아직 몰라요. 포뇨강사에게 물어봐 주세요.', kakao: true };
const OFFLINE: Line = { text: '지금은 답을 불러오지 못했어요. 포뇨강사에게 물어봐 주세요.', kakao: true };

/** 요금·시간처럼 투어마다 다른 것 — 투어를 말하지 않았으면 고르게 한다 */
const KINDS = ['스노클링', '체험다이빙', '펀다이빙', '낚시', '요트'];

const tourLinks = (slugs: string[], here?: string) =>
  slugs.flatMap((slug) => {
    const t = getTourCatalogEntry(slug);
    if (!t) return [];
    return slug === here ? [{ href: '#book', label: '예약 칸으로 가기' }] : [{ href: `/tours/${slug}`, label: t.name }];
  });

function reply(question: string, items: AskItem[], tour?: string): { mood: WhaleMood; line: Line } {
  const m = matchAsk(question, items, tour);
  switch (m.kind) {
    case 'answer':
      return { mood: 'hello', line: { title: m.item.ask, text: m.item.answer } };
    case 'near':
      return { mood: 'hello', line: { text: '이 가운데 찾으시는 질문이 있나요?', asks: [...m.items.map((i) => i.ask), NOT_THESE] } };
    case 'price':
      return {
        mood: 'hello',
        line: !m.tours.length
          ? { text: '요금은 투어마다 달라요. 어떤 투어가 궁금하세요?', asks: KINDS.map((k) => `${k} 요금`) }
          : m.tours[0] === tour
            ? { text: '이 화면의 예약 칸에 요금이 적혀 있어요.', links: tourLinks(m.tours, tour) }
            : { text: '요금은 투어 화면의 예약 칸에 적혀 있어요.', links: tourLinks(m.tours, tour) }
      };
    case 'time':
      return {
        mood: 'hello',
        line: !m.tours.length
          ? { text: '시간은 투어마다 달라요. 어떤 투어가 궁금하세요?', asks: KINDS.map((k) => `${k} 몇 시간 걸려요?`) }
          : m.tours[0] === tour
            ? { text: '이 화면의 위쪽에 걸리는 시간과 출발 시간이 적혀 있어요.' }
            : { text: '걸리는 시간과 출발 시간은 투어 화면에 적혀 있어요.', links: tourLinks(m.tours, tour) }
      };
    case 'date':
      return {
        mood: 'hello',
        line: {
          text: '예약 화면의 달력에서 날짜를 누르면 바로 문의하실 수 있어요. 문의하시면 카카오톡 채널로 확정 안내를 드려요.',
          links: [{ href: tour ? `/reserve?tour=${tour}` : '/reserve', label: '예약 화면 열기' }]
        }
      };
    case 'human':
      return { mood: 'hello', line: { text: '포뇨강사에게 카카오톡으로 바로 물어보실 수 있어요.', kakao: true } };
    case 'hello':
      return { mood: 'hello', line: { text: '안녕하세요! 무엇이 궁금하세요?' } };
    case 'thanks':
      return { mood: 'hello', line: { text: '천만에요! 더 궁금한 게 있으면 언제든 불러 주세요.' } };
    default:
      return { mood: 'sorry', line: UNKNOWN };
  }
}

/** 물어보는 창 — 올려 둔 답만 보인다. 적은 말은 이 화면 밖으로 나가지 않는다. */
export default function AskPanel({
  open,
  onClose,
  tour,
  kakaoUrl
}: {
  open: boolean;
  onClose: () => void;
  tour?: string;
  kakaoUrl: string;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const answers = useRef<Promise<AskItem[]> | null>(null);
  const [items, setItems] = useState<AskItem[]>([]);
  const [lines, setLines] = useState<Line[]>([HELLO]);
  const [seen, setSeen] = useState<string[]>([]);
  const [mood, setMood] = useState<WhaleMood>('hello');
  const [text, setText] = useState('');

  const load = () => {
    answers.current ??= fetch('/api/asked')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { items: AskItem[] }) => {
        setItems(d.items);
        return d.items;
      })
      .catch((e) => {
        answers.current = null; // 다음 물음에서 다시 받아 본다
        throw e;
      });
    return answers.current;
  };

  // 폰은 뒤 화면을 멈추고 아래에서 올라온다. 넓은 화면은 읽던 곳 옆에 작게 뜬다.
  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (!open) {
      if (d.open) d.close();
      return;
    }
    load().catch(() => {});
    const phone = !window.matchMedia('(min-width: 1024px)').matches;
    if (!d.open) {
      if (phone) d.showModal();
      else d.show();
    }
    if (!phone) {
      input.current?.focus();
      return;
    }
    d.focus();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // 자판이 올라오면 그 위에 맞춘다(아이폰은 화면 크기를 줄여 주지 않는다)
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv) return;
      const under = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      d.style.setProperty('--seen', `${vv.height}px`);
      d.style.setProperty('--under', `${under}px`);
    };
    fit();
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    return () => {
      document.body.style.overflow = before;
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
    };
  }, [open]);

  // 답이 길어도 물은 말부터 보이게 — 맨 아래가 아니라 마지막 물음을 위로 올린다
  useEffect(() => {
    const el = log.current;
    const asked = el?.querySelectorAll<HTMLElement>('.me');
    const last = asked?.[asked.length - 1];
    if (el && last) el.scrollTo({ top: last.offsetTop - 14, behavior: 'smooth' });
  }, [lines]);

  const busy = mood === 'think';

  const ask = async (question: string) => {
    const q = question.trim().slice(0, 200);
    if (!q || busy) return;
    setText('');
    setLines((l) => [...l, { me: true, text: q }]);
    if (q === NOT_THESE) {
      setMood('sorry');
      setLines((l) => [...l, UNKNOWN]);
      return;
    }
    setMood('think');
    const wait = new Promise((r) => setTimeout(r, THINK_MS));
    let next: { mood: WhaleMood; line: Line };
    try {
      next = reply(q, await load(), tour);
    } catch {
      next = { mood: 'sorry', line: OFFLINE };
    }
    await wait;
    setMood(next.mood);
    setLines((l) => [...l, next.line]);
    const title = next.line.title;
    if (title) setSeen((s) => [...s, title]);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(text);
  };
  // 한글을 마저 조합하는 엔터는 보내지 않는다(사파리는 그대로 두면 끝 글자가 한 번 더 간다)
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
  };

  const last = lines[lines.length - 1];
  const more = busy || last.asks || last.me ? [] : suggestAsks(items, seen, tour, lines.length === 1 ? 4 : 2);
  const chip = (q: string) => (
    <button key={q} type="button" onClick={() => void ask(q)} disabled={busy}>
      {q}
    </button>
  );

  return (
    <dialog
      ref={box}
      className="ask-box"
      aria-label="고래상어에게 물어보기"
      tabIndex={-1}
      onClose={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="ask-in">
        <header>
          <Whale key={mood} mood={mood} />
          <p>
            무엇이 궁금하세요?
            <small>올려 둔 답을 바로 찾아 드려요</small>
          </p>
          <button type="button" onClick={onClose} aria-label="닫기">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div ref={log} className="ask-log" aria-live="polite">
          {lines.map((l, i) => (
            <div key={i} className={l.me ? 'me' : 'it'}>
              {l.title && <b>{l.title}</b>}
              <p className="user-text whitespace-pre-line">{l.text}</p>
              {l.links?.map((k) =>
                k.href.startsWith('#') ? (
                  <a key={k.href} href={k.href} className="to" onClick={onClose}>
                    {k.label}
                  </a>
                ) : (
                  <Link key={k.href} href={k.href} className="to" onClick={onClose}>
                    {k.label}
                  </Link>
                )
              )}
              {l.kakao && (
                <a href={kakaoUrl} target="_blank" rel="noreferrer" className="to talk">
                  <Icon name="chat" className="h-5 w-5 fill-current" />
                  카카오톡으로 물어보기
                </a>
              )}
              {l.asks && i === lines.length - 1 && <div className="ask-chips">{l.asks.map(chip)}</div>}
            </div>
          ))}
          {busy && (
            <div className="it wait">
              <span className="sr-only">답을 찾고 있어요</span>
              <i />
              <i />
              <i />
            </div>
          )}
          {more.length > 0 && <div className="ask-chips">{more.map((i) => chip(i.ask))}</div>}
        </div>
        <form onSubmit={submit}>
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            maxLength={200}
            enterKeyHint="send"
            autoComplete="off"
            placeholder="예: 비가 오면 어떻게 돼요?"
            aria-label="물어볼 말"
          />
          <button type="submit" disabled={!text.trim() || busy} aria-label="물어보기">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
            </svg>
          </button>
        </form>
      </div>
    </dialog>
  );
}
