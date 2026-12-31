'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { saveGeoChecks } from '@/app/admin/geo-actions';
import { GEO_PLATFORM_GUIDE, GEO_PLATFORMS, GEO_QUESTIONS, type GeoCheck, type GeoPlatform } from '@/lib/geo-checks';
import { readAnswer, withRead, type AnswerRead } from '@/lib/geo-answer';
import { joinPlaces, listOf, splitPlaces } from '@/lib/geo-places';
import { safeAction } from '@/lib/safe-action';
import { useSaveStatus, SaveStatusBadge } from './save-status';

const inputCls =
  'w-full rounded-button border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted';

type Row = {
  question: string;
  mentioned: boolean;
  cited: boolean;
  recommended: boolean;
  citedUrl: string;
  /** 함께 나온 업체 — 쉼표로 잇는다 */
  shops: string;
  /** AI가 참고한 사이트 — 쉼표로 잇는다. 저장할 때 업체와 한 칸에 합친다(lib/geo-places) */
  sites: string;
  summary: string;
};
type Draft = { rows: Row[]; extra: Row };

/** 적다가 새로고침하거나 폰이 화면을 닫아도 남게 — 두 주 지나면 버린다 */
const KEEP = 'okinity-geo-asked';
const KEEP_FOR = 14 * 86_400_000;
type Kept = { at: number; checkedOn: string; platform: GeoPlatform; drafts: Record<string, Draft> };

function readKept(): Kept | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as Kept | null;
    return k?.drafts && Object.keys(k.drafts).length && Date.now() - k.at < KEEP_FOR && GEO_PLATFORMS.includes(k.platform) ? k : null;
  } catch {
    return null;
  }
}
function keep(k: Omit<Kept, 'at'>) {
  try {
    if (!Object.keys(k.drafts).length) localStorage.removeItem(KEEP);
    else localStorage.setItem(KEEP, JSON.stringify({ ...k, at: Date.now() }));
  } catch {
    // 저장 공간이 막힌 브라우저 — 이어 적기만 안 될 뿐 기록은 된다
  }
}

const blankRow = (question: string): Row => ({
  question,
  mentioned: false,
  cited: false,
  recommended: false,
  citedUrl: '',
  shops: '',
  sites: '',
  summary: ''
});

/** 'okinity.com/ko' 처럼 주소만 붙여넣어도 저장되게 — 앞에 https:// 를 붙인다. */
function withScheme(url: string): string {
  const v = url.trim();
  return v && !/^https?:\/\//i.test(v) ? `https://${v}` : v;
}

/** 그 날짜·플랫폼에 이미 저장한 기록이 있으면 불러와 고칠 수 있게. 고정 질문 10개 + 기타 질문 1칸. */
function rowsFor(checks: GeoCheck[], checkedOn: string, platform: string): { rows: Row[]; extra: Row; existing: number } {
  const saved = checks.filter((c) => c.checkedOn === checkedOn && c.platform === platform);
  const toRow = (c: GeoCheck): Row => {
    const { shops, sites } = splitPlaces(c.competitors);
    return {
      question: c.question,
      mentioned: c.mentioned,
      cited: c.cited,
      recommended: c.recommended,
      citedUrl: c.citedUrl ?? '',
      shops: shops.join(', '),
      sites: sites.join(', '),
      summary: c.summary ?? ''
    };
  };
  const fixed = new Set<string>(GEO_QUESTIONS);
  const other = saved.find((c) => !fixed.has(c.question));
  return {
    rows: GEO_QUESTIONS.map((q) => {
      const c = saved.find((s) => s.question === q);
      return c ? toRow(c) : blankRow(q);
    }),
    extra: other ? toRow(other) : blankRow(''),
    existing: saved.length
  };
}

/** 붙여 넣은 답에서 찾은 것을 한 줄로 */
function readLine(read: AnswerRead): string {
  const name = read.mentioned
    ? '오키니티가 나왔어요. 추천한 것인지는 읽고 눌러 주세요.'
    : read.doubt
      ? '오키니티 이름은 있는데 못 찾았다는 말로 보여요. 읽고 정해 주세요.'
      : read.cited
        ? '이름은 없고 okinity.com 링크만 있어요.'
        : '오키니티는 안 나왔어요.';
  const found = [read.shops.length && `업체 ${read.shops.length}곳`, read.sites.length && `사이트 ${read.sites.length}곳`].filter(Boolean).join(', ');
  const sites = read.sites.length || read.cited ? '' : ' 링크는 함께 복사되지 않았으니, 답에 출처가 보이면 적어 주세요.';
  return `${name}${found ? ` ${found}을 적었어요.` : ''}${sites}`;
}

/** 답을 통째로 붙여 넣는 칸 — 읽고 나면 비운다. 붙여 넣은 글은 어디에도 저장하지 않는다. */
function PasteBox({ label, onAnswer }: { label: string; onAnswer: (text: string, html: string) => void }) {
  const [typed, setTyped] = useState('');
  return (
    <textarea
      className="box paste"
      rows={1}
      aria-label={label}
      placeholder="AI 답을 여기에 붙여 넣기"
      value={typed}
      onPaste={(e) => {
        e.preventDefault();
        onAnswer(e.clipboardData.getData('text/plain'), e.clipboardData.getData('text/html'));
        setTyped('');
      }}
      onChange={(e) => {
        // 붙여넣기 신호 없이 글자만 넣는 폰 자판이 있다
        const next = e.target.value;
        if (next.length - typed.length < 20) return setTyped(next);
        onAnswer(next, '');
        setTyped('');
      }}
    />
  );
}

/**
 * AI 답변 기록 입력 — 날짜·플랫폼을 고르고 질문 10개의 언급·출처·추천을 체크해 한 번에 저장.
 * 답을 붙여 넣으면 언급·출처·업체·사이트를 찾아 채운다(lib/geo-answer, AI를 부르지 않는다).
 * 같은 날짜·플랫폼을 다시 저장하면 덮어쓴다(lib/geo-store replaceGeoChecks).
 */
export default function GeoCheckForm({ checks, today, disabled }: { checks: GeoCheck[]; today: string; disabled?: boolean }) {
  const [checkedOn, setCheckedOn] = useState(today);
  const [platform, setPlatform] = useState<GeoPlatform>(GEO_PLATFORMS[0]);
  const guide = GEO_PLATFORM_GUIDE[platform];
  const initial = useMemo(() => rowsFor(checks, checkedOn, platform), [checks, checkedOn, platform]);
  // 날짜·플랫폼별로 입력 중인 내용을 따로 보관 — 저장 전에 다른 플랫폼을 눌러도 사라지지 않게
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const known = useMemo(() => checks.flatMap((c) => splitPlaces(c.competitors).shops), [checks]);
  /** 칸마다 방금 읽은 것과 읽기 전 모습(되돌리기) */
  const [reads, setReads] = useState<Record<string, { read: AnswerRead; before: Row }>>({});
  const [resumed, setResumed] = useState(false);
  /** 업체·사이트·메모 칸을 펼친 질문 — 적힌 것이 있으면 저절로 펼쳐진다 */
  const [opened, setOpened] = useState<Record<string, true>>({});
  const ready = useRef(false);
  const key = `${checkedOn}|${platform}`;
  const rows = drafts[key]?.rows ?? initial.rows;
  const extra = drafts[key]?.extra ?? initial.extra;
  const unsaved = (p: string) => Boolean(drafts[`${checkedOn}|${p}`]);
  const { status, show } = useSaveStatus();
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);

  useEffect(() => {
    const k = readKept();
    if (k) {
      setDrafts(k.drafts);
      setCheckedOn(k.checkedOn);
      setPlatform(k.platform);
      setResumed(true);
    }
  }, []);
  useEffect(() => {
    // 첫 그리기에서는 남아 있던 것을 덮지 않는다
    if (ready.current) keep({ checkedOn, platform, drafts });
    ready.current = true;
  }, [checkedOn, platform, drafts]);

  function discard() {
    if (!confirm('저장하지 않고 적어 둔 것을 모두 지울까요? 이미 저장한 기록은 그대로예요.')) return;
    setDrafts({});
    setReads({});
    setResumed(false);
    setCheckedOn(today);
  }

  const setRow = (i: number, patch: Partial<Row>) =>
    setDrafts((d) => ({ ...d, [key]: { rows: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)), extra } }));
  const setExtra = (patch: Partial<Row>) => setDrafts((d) => ({ ...d, [key]: { rows, extra: { ...extra, ...patch } } }));

  async function copy(i: number, q: string) {
    try {
      await navigator.clipboard.writeText(q);
      setCopied(i);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // 클립보드 차단 — 직접 선택해 복사
    }
  }

  const isBlank = (r: Row) => !(r.mentioned || r.cited || r.recommended || r.shops || r.sites || r.summary || reads[`${key}|${r.question}`]);

  async function save() {
    const all = extra.question.trim() ? [...rows, extra] : rows;
    const blanks = all.filter(isBlank).length;
    if (blanks && !confirm(`${blanks}개 질문은 비어 있어요. 물어봤는데 오키니티가 안 나온 것으로 저장할까요?\n아직 안 물어봤다면 취소하세요. 적은 것은 이 기기에 남아 있어요.`)) return;
    const payload = all.map(({ shops, sites, ...r }) => ({
      ...r,
      citedUrl: r.cited ? withScheme(r.citedUrl) : '',
      competitors: joinPlaces(listOf(shops), listOf(sites))
    }));
    setSaving(true);
    const res = await safeAction(() => saveGeoChecks(checkedOn, platform, payload));
    setSaving(false);
    if (res.ok) {
      setDrafts((d) => {
        const { [key]: _saved, ...rest } = d;
        return rest;
      });
      setReads({});
      setResumed(false);
      show(`${platform} ${res.saved}개 질문을 저장했습니다.`);
    } else show(res.error ?? '저장 실패', 'err');
  }

  const box = (checked: boolean, onChange: (v: boolean) => void, label: string) => (
    <button type="button" className="chip" aria-pressed={checked} onClick={() => onChange(!checked)}>
      {label}
    </button>
  );

  const line = (label: string, value: string, onChange: (v: string) => void, more: { maxLength: number; placeholder?: string; inputMode?: 'url' }) => (
    <label className="note block">
      {label}
      <input className={`${inputCls} mt-1`} value={value} onChange={(e) => onChange(e.target.value)} {...more} />
    </label>
  );

  const fields = (r: Row, set: (p: Partial<Row>) => void) => {
    const id = `${key}|${r.question}`;
    const got = reads[id];
    const open = Boolean(opened[id] || r.cited || r.shops || r.sites || r.summary);
    const show = () => setOpened((all) => (all[id] ? all : { ...all, [id]: true }));
    const maybe = got?.read.maybe.filter((n) => !listOf(r.shops).includes(n)) ?? [];
    return (
      <>
        <PasteBox
          label={`“${r.question}”에 AI가 한 답 붙여 넣기`}
          onAnswer={(text, html) => {
            const read = readAnswer({ text, html, question: r.question, known });
            set(withRead(r, read));
            setReads((all) => ({ ...all, [id]: { read, before: r } }));
          }}
        />
        {got && (
          <p className="note mt-2" role="status">
            {readLine(got.read)}{' '}
            <button
              type="button"
              className="py-2 underline underline-offset-4"
              onClick={() => {
                set(got.before);
                setReads(({ [id]: _undone, ...rest }) => rest);
              }}
            >
              되돌리기
            </button>
          </p>
        )}
        {maybe.length > 0 && (
          <div className="mt-2">
            <p className="note">처음 보는 이름이에요. 다른 업체가 맞으면 눌러 주세요.</p>
            <div className="chips !mt-2">
              {maybe.map((n) => (
                <button key={n} type="button" className="chip" onClick={() => set({ shops: joinPlaces([...listOf(r.shops), n], []) })}>
                  + {n}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="chips !mt-3">
          {box(r.mentioned, (v) => set({ mentioned: v }), '언급')}
          {box(r.cited, (v) => set({ cited: v }), '출처(링크)')}
          {box(r.recommended, (v) => set({ recommended: v }), '추천')}
        </div>
        {open ? (
          // 고치다가 다 지워도 칸이 닫히지 않게, 손대면 펼친 것으로 둔다
          <div className="mt-3 grid gap-x-3 gap-y-2 sm:grid-cols-2" onFocus={show}>
            {/* 출처 주소는 '출처'를 체크했을 때만(입력 칸 줄이기). 체크를 풀면 저장 때 비운다. */}
            {r.cited && line('출처로 나온 우리 주소', r.citedUrl, (v) => set({ citedUrl: v }), { maxLength: 480, placeholder: 'https://…', inputMode: 'url' })}
            {line('함께 나온 업체', r.shops, (v) => set({ shops: v }), { maxLength: 500, placeholder: '쉼표로 구분' })}
            {line('AI가 참고한 다른 사이트', r.sites, (v) => set({ sites: v }), { maxLength: 480, placeholder: '쉼표로 구분' })}
            {line('메모', r.summary, (v) => set({ summary: v }), { maxLength: 2000, placeholder: '틀린 정보, AI 개요 없음 등' })}
          </div>
        ) : (
          <button type="button" className="note mt-1 min-h-[44px] underline underline-offset-4" onClick={show}>
            업체·사이트·메모 직접 적기
          </button>
        )}
      </>
    );
  };

  return (
    <div>
      {resumed && (
        <p className="note mb-4" role="status">
          적다 만 기록을 그대로 이어 두었어요.{' '}
          <button type="button" className="py-2 underline underline-offset-4" onClick={discard}>
            지우고 새로 적기
          </button>
        </p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-muted">
          날짜
          <input
            type="date"
            className={`${inputCls} mt-1 block w-auto`}
            value={checkedOn}
            max={today}
            onChange={(e) => e.target.value && setCheckedOn(e.target.value)}
          />
        </label>
        <div className="text-sm text-muted">
          플랫폼
          <div className="chips !mt-1" role="radiogroup" aria-label="플랫폼">
            {GEO_PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={platform === p}
                onClick={() => setPlatform(p)}
                className="chip"
              >
                {p}
                {unsaved(p) && platform !== p && <span className="ml-1 text-amber-600" title="저장 안 한 입력 있음">●</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* 고른 플랫폼에서 묻는 방법 — 매뉴얼과 같은 내용(lib/geo-checks GEO_PLATFORM_GUIDE) */}
      <div className="mt-6 border-l-4 border-brand pl-4 text-[13px] text-ink">
        <p className="font-semibold">
          {platform}에서 묻는 법 <span className="font-normal text-muted">· {guide.where}</span>
        </p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          {guide.steps.map((s) => (
            <li key={s} className="leading-relaxed">
              {s}
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-2 text-xs text-muted">
        {initial.existing > 0
          ? `이 날짜에 저장한 ${platform} 기록 ${initial.existing}개를 불러왔어요. 고친 뒤 저장하면 덮어씁니다.`
          : '새 기록입니다. 체크하지 않은 질문은 "언급 없음"으로 저장돼요.'}
        {Object.keys(drafts).some((k) => k !== key) && ' 주황 점(●)은 저장하지 않은 플랫폼입니다.'}
      </p>

      <ol className="mt-6 border-t-2 border-ink">
        {rows.map((r, i) => (
          <li key={r.question} className="border-b border-line py-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[19px] font-extrabold leading-snug tracking-tight text-ink">
                {i + 1}. {r.question}
              </p>
              <button
                type="button"
                onClick={() => copy(i, r.question)}
                className="act2 quiet shrink-0"
              >
                {copied === i ? '복사됨' : '질문 복사'}
              </button>
            </div>
            {fields(r, (p) => setRow(i, p))}
          </li>
        ))}
        <li className="py-5">
          <input
            className={inputCls}
            value={extra.question}
            onChange={(e) => setExtra({ question: e.target.value })}
            placeholder="기타 질문 (비워 두면 저장하지 않아요)"
            maxLength={200}
          />
          {extra.question.trim() && fields(extra, setExtra)}
        </li>
      </ol>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={disabled || saving}
          className="act"
        >
          {saving ? '저장 중…' : `${platform} 기록 저장`}
        </button>
        <SaveStatusBadge status={status} />
      </div>
    </div>
  );
}
