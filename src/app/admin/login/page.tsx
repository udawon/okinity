import { enterPractice } from '@/app/admin/actions';
import DeckWater from '@/components/admin/DeckWater';
import LoginForm from '@/components/admin/LoginForm';
import { practiceMode } from '@/lib/practice-mode';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage({
  searchParams
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  const practice = practiceMode();

  return (
    <div className="deck" data-tall="">
      <DeckWater />
      <header className="sky" style={{ height: 'var(--sea)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-white.png" alt="OKINITY" width={819} height={235} className="h-11 w-auto" />
      </header>
      <div className="rail" aria-hidden />
      <main className="floor">
        <div className="now">
          <h2 style={{ fontSize: 'clamp(34px, 4vw, 54px)' }}>{practice ? '여기는 연습판이에요' : '어드민에 들어가기'}</h2>
          {practice ? (
            <>
              <p className="say" style={{ marginTop: 16 }}>
                손님은 모두 가짜이고, 무엇을 저장해도 본 사이트와 실제 예약은 바뀌지 않아요. 저장한 것은 이 폰(브라우저)에만
                남아요.
              </p>
              <form action={enterPractice} className="do">
                <input type="hidden" name="from" value={from ?? '/admin'} />
                <button type="submit" className="act">
                  연습판 들어가기
                </button>
              </form>
            </>
          ) : (
            <LoginForm from={from ?? '/admin'} />
          )}
        </div>
      </main>
    </div>
  );
}
