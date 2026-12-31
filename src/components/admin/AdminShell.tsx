import type { ReactNode } from 'react';
import Link from 'next/link';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import { logout } from '@/app/admin/actions';
import AdminBelt, { AdminTabs } from './AdminBelt';
import DeckWater from './DeckWater';
import PracticeStrip from './PracticeStrip';

/**
 * 어드민 공통 틀 — 위는 바다와 떠 있는 메뉴 띠, 난간 아래는 일하는 갑판.
 * 모든 어드민 화면이 이 틀로 내용을 감싼다.
 */
export default function AdminShell({
  title,
  back,
  actions,
  tall = false,
  wide = false,
  children
}: {
  title: ReactNode;
  /** 편집 화면의 "← 목록" */
  back?: { href: string; label: string };
  /** 갑판 맨 위 오른쪽 단추 자리(선택) */
  actions?: ReactNode;
  /** 바다를 조금 더 넓게 — 첫 화면 */
  tall?: boolean;
  /** 달력·손님 화면처럼 넓게 쓰는 화면 */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <PracticeStrip />
      <div className="deck" data-tall={tall ? '' : undefined} data-low={wide ? '' : undefined}>
        <DeckWater />
        <AdminBelt />
        <header className="sky">
          <div>
            {back && (
              <Link href={back.href} className="back">
                ← {back.label}
              </Link>
            )}
            <h1>{title}</h1>
          </div>
          <AdminTabs />
        </header>
        <div className="rail" aria-hidden />
        <main className="floor">
          {!isSupabaseEnabled() && (
            <p className="mb-8 rounded-card border-2 border-amber-500 bg-amber-50 p-4 text-amber-950">
              <b>저장소가 연결되지 않아 저장할 수 없어요.</b> <code>.env.local</code>에 <code>SUPABASE_URL</code>과{' '}
              <code>SUPABASE_SERVICE_ROLE_KEY</code>를 넣어 주세요.
            </p>
          )}
          {actions && <div className="mb-6 flex flex-wrap justify-end gap-3">{actions}</div>}
          {children}
        </main>
        <footer className="foot">
          <a href="/ko" target="_blank" rel="noreferrer">
            손님 화면 보기
          </a>
          <form action={logout}>
            <button type="submit">나가기</button>
          </form>
        </footer>
      </div>
    </>
  );
}
