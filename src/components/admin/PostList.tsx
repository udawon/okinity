'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createBlogPost, deleteBlogPost } from '@/app/admin/blog-actions';
import { createNotice, deleteNotice } from '@/app/admin/notice-actions';
import { safeAction } from '@/lib/safe-action';

const KIND = {
  blog: { name: '글', create: createBlogPost, remove: deleteBlogPost },
  notice: { name: '공지', create: createNotice, remove: deleteNotice }
};

/** 올린 글·공지 목록 — 제목이 크게, 줄 전체를 누르면 편집. */
export default function PostList({
  kind,
  posts,
  disabled = false
}: {
  kind: keyof typeof KIND;
  posts: { id: string; title: string; date: string; published: boolean; pinned?: boolean }[];
  disabled?: boolean;
}) {
  const { name, create, remove } = KIND[kind];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function run(job: () => Promise<{ error?: string; id?: string }>) {
    setBusy(true);
    setMsg('');
    const res = await safeAction(job);
    setBusy(false);
    if (res.error) setMsg(res.error);
    return res;
  }

  return (
    <div className="max-w-[980px]">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="act2"
          disabled={disabled || busy}
          onClick={async () => {
            const res = await run(create);
            if (!res.error && res.id) router.push(`/admin/${kind}/${res.id}`);
          }}
        >
          새 {name} 쓰기
        </button>
        {kind === 'blog' && (
          <Link href="/admin/log" className="act2 quiet">
            투어 기록으로 남기기
          </Link>
        )}
      </div>
      {msg && (
        <p role="alert" className="mt-3 bad">
          {msg}
        </p>
      )}

      {posts.length === 0 ? (
        <p className="note mt-8">아직 올린 {name}이 없어요.</p>
      ) : (
        <ul className="lines posts mt-8">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/${kind}/${p.id}`}>
                <span>
                  <b>{p.title || '(제목 없음)'}</b>
                  <small>
                    {p.date}
                    {p.pinned && ' · 맨 위 고정'}
                    {!p.published && <i> · 숨김</i>}
                  </small>
                </span>
              </Link>
              <button
                type="button"
                disabled={disabled || busy}
                aria-label={`“${p.title || '제목 없음'}” 삭제`}
                onClick={async () => {
                  if (!confirm(`“${p.title || '제목 없음'}” ${name}을 삭제할까요? 되돌릴 수 없어요.`)) return;
                  const res = await run(() => remove(p.id));
                  if (!res.error) router.refresh();
                }}
              >
                삭제
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
