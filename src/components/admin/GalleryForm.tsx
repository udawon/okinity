'use client';

import { useState } from 'react';
import { saveContent } from '@/app/admin/content-actions';
import MediaInput from './MediaInput';
import { useSaveStatus, SaveStatusBadge } from './save-status';
import { safeAction } from '@/lib/safe-action';

type Item = { image: string; caption?: string };
/** 편집 중 항목 — id 는 화면 전용(삭제·이동해도 칸이 섞이지 않게), 저장할 때 뺀다. */
type Row = Item & { id: string };
let rowSeq = 0;
const withId = (it: Item): Row => ({ ...it, id: `g${++rowSeq}` });

const inputCls =
  'w-full rounded-button border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted';

/** 갤러리 이미지 배열 편집 — 추가/삭제/캡션. gallery 키에 { items } 저장. */
export default function GalleryForm({
  defaults,
  disabled = false
}: {
  defaults: Item[];
  disabled?: boolean;
}) {
  const [items, setItems] = useState<Row[]>(() => defaults.map(withId));
  const { status, show, showSaved } = useSaveStatus();
  const [saving, setSaving] = useState(false);

  const patch = (i: number, p: Partial<Item>) =>
    setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...p } : it)));
  const remove = (i: number) => setItems((arr) => arr.filter((_, idx) => idx !== i));
  const add = () => setItems((arr) => [...arr, withId({ image: '', caption: '' })]);
  // 노출 순서 변경(위/아래로 한 칸 이동).
  const move = (i: number, dir: -1 | 1) =>
    setItems((arr) => {
      const j = i + dir;
      if (j < 0 || j >= arr.length) return arr;
      const next = arr.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  async function save() {
    setSaving(true);
    const clean = items.filter((it) => it.image.trim()).map(({ image, caption }) => ({ image, caption }));
    const res = await safeAction(() => saveContent('gallery', { items: clean }));
    setSaving(false);
    if (res.ok) showSaved(`저장되었습니다 (${clean.length}장).`, res.sync);
    else show(res.error ?? '저장 실패', 'err');
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((it, i) => (
          <div key={it.id} className="space-y-2 rounded-card border border-line bg-bg/40 p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink">#{i + 1}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={disabled || i === 0}
                  aria-label="위로"
                  className="rounded border border-line px-1.5 text-sm text-ink hover:border-brand disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={disabled || i === items.length - 1}
                  aria-label="아래로"
                  className="rounded border border-line px-1.5 text-sm text-ink hover:border-brand disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  disabled={disabled}
                  className="text-sm text-red-600 hover:underline disabled:opacity-50"
                >
                  삭제
                </button>
              </div>
            </div>
            <MediaInput
              prefix="gallery"
              value={it.image}
              accept="image/*"
              disabled={disabled}
              onChange={(url) => patch(i, { image: url })}
            />
            <input
              value={it.caption ?? ''}
              onChange={(e) => patch(i, { caption: e.target.value })}
              placeholder="사진 설명 (안 적어도 돼요)"
              disabled={disabled}
              className={inputCls}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={add}
          disabled={disabled}
          className="rounded-button border border-line bg-surface px-4 py-2 text-sm text-ink hover:border-brand disabled:opacity-50"
        >
          + 이미지 추가
        </button>
        <button
          type="button"
          onClick={save}
          disabled={disabled || saving}
          className="rounded-button bg-brand px-5 py-2 text-sm font-semibold text-brand-contrast hover:bg-brand-dark disabled:opacity-50"
        >
          {saving ? '저장 중…' : '갤러리 저장'}
        </button>
        <SaveStatusBadge status={status} />
      </div>
    </div>
  );
}
