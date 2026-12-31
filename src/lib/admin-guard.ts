import 'server-only';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ADMIN_COOKIE, verifySession } from './admin-auth';
import { practiceMode } from './practice-mode';

/** 서버 액션은 밖에서도 부를 수 있다 — 미들웨어와 별개로 세션을 다시 확인한다. */
export async function requireAdmin(): Promise<void> {
  const jar = await cookies();
  if (!(await verifySession(jar.get(ADMIN_COOKIE)?.value))) throw new Error('unauthorized');
}

/**
 * 저장 뒤 화면을 새로 그리게 한다. 연습판에서는 부르지 않는다 — 쿠키가 바뀌어 저절로 새로 그려지고,
 * 무효화하면 캐시에 둔 연습 기록까지 지워진다.
 */
export function refresh(path: string, type?: 'layout' | 'page'): void {
  if (!practiceMode()) revalidatePath(path, type);
}
