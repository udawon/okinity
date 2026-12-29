import { startPracticeOver } from '@/app/admin/actions';
import { practiceMode } from '@/lib/practice-mode';
import { readPractice } from '@/lib/practice';

/** 연습판 알림 — 어느 화면에서나 맨 위에 한 줄. 본 사이트에서는 아무것도 그리지 않는다. */
export default async function PracticeStrip() {
  if (!practiceMode()) return null;
  const { lost } = await readPractice();
  return (
    <div className="practice" role="note">
      <span>
        <b>연습판</b> <span className="more">마음껏 저장해 보세요. 손님은 모두 가짜이고, 본 사이트와</span> 실제 예약은 바뀌지 않아요.
        {lost && ' 한동안 쓰지 않아 처음 상태로 돌아왔어요.'}
      </span>
      <form action={startPracticeOver}>
        <button type="submit">처음 상태로</button>
      </form>
    </div>
  );
}
