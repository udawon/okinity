import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { unstable_cache } from 'next/cache';
import { PRACTICE_COOKIE } from './practice-mode';
import { seedPractice, type PracticeState } from './practice-state';
import { okinawaTodayKey } from './okinawa-date';
import type { Inquiry, InquiryStatus, InquiryStore, NewInquiry } from './inquiries/types';

/**
 * 연습 기록 보관 — 새 저장소를 만들지 않고 Next 데이터 캐시에 둔다(실제 저장소에는 아무것도 쓰지 않는다).
 * 저장할 때마다 새 판을 남기고 쿠키가 최신 판을 가리킨다 → 브라우저마다 따로, 새로 고쳐도 그대로.
 * 캐시가 비워지면 처음 상태로 돌아간다(연습이라 괜찮다. 화면에 알린다).
 */

/** 이 서버에서 방금 남긴 것 — 캐시에 닿기 전에도 바로 다시 읽게 */
const recent = new Map<string, string>();
const RECENT_MAX = 80;

const fromRecent = async (key: string): Promise<string> => {
  const value = recent.get(key);
  if (value === undefined) throw new Error('연습 기록 없음');
  return value;
};
// unstable_cache는 함수의 글자(toString)까지 열쇠에 섞는다. 실제 빌드에서는 그 글자가 화면 묶음마다 다르게 줄어들어
// 저장한 곳과 읽는 곳의 열쇠가 어긋난다 → 이름을 고정한다(2026-12-29 빌드 시험에서 저장이 사라지던 까닭).
fromRecent.toString = () => 'okinity-practice';
const box = unstable_cache(fromRecent, ['okinity-practice'], { revalidate: false });

async function put(key: string, value: string): Promise<void> {
  recent.set(key, value);
  if (recent.size > RECENT_MAX) recent.delete(recent.keys().next().value!);
  await box(key);
}

async function take(key: string): Promise<string | null> {
  const here = recent.get(key);
  if (here !== undefined) return here;
  // 다른 서버가 막 남긴 것은 잠깐 뒤에 보인다
  for (const wait of [0, 250, 700]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      return await box(key);
    } catch {
      // 아직 없음
    }
  }
  return null;
}

const fresh = () => seedPractice(okinawaTodayKey(), new Date());

/** 지금 이 브라우저의 연습 기록. lost: 있던 기록이 비워져 처음 상태로 돌아갔는지 */
export async function readPractice(): Promise<{ state: PracticeState; lost: boolean }> {
  const ref = (await cookies()).get(PRACTICE_COOKIE)?.value;
  if (!ref) return { state: fresh(), lost: false };
  const raw = await take(`state:${ref}`);
  return raw ? { state: JSON.parse(raw) as PracticeState, lost: false } : { state: fresh(), lost: true };
}

const cookieOptions = {
  httpOnly: true,
  secure: Boolean(process.env.VERCEL_ENV),
  sameSite: 'lax',
  path: '/',
  maxAge: 60 * 60 * 24 * 60
} as const;

let queue: Promise<unknown> = Promise.resolve();

/** 연습 기록을 고친다(서버 액션 안에서만). 한 번에 하나씩 — 같은 저장 안에서 서로 덮어쓰지 않게. */
export function changePractice<T>(change: (state: PracticeState) => T): Promise<T> {
  const run = queue.then(async () => {
    const { state } = await readPractice();
    const result = change(state);
    const ref = randomUUID();
    await put(`state:${ref}`, JSON.stringify(state));
    (await cookies()).set(PRACTICE_COOKIE, ref, cookieOptions);
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

/** 처음 상태로 — 연습으로 저장한 것을 모두 버린다. */
export async function resetPractice(): Promise<void> {
  (await cookies()).delete(PRACTICE_COOKIE);
}

// ── 연습 예약 ─────────────────────────────────────────────────────────

function edit(id: string, change: (q: Inquiry) => void): Promise<boolean> {
  return changePractice((s) => {
    const q = s.inquiries.find((x) => x.id === id);
    if (q) change(q);
    return Boolean(q);
  });
}

export const practiceInquiries: InquiryStore = {
  create: (input: NewInquiry) =>
    changePractice((s) => {
      const q: Inquiry = { ...input, id: randomUUID(), createdAt: new Date().toISOString(), status: 'tentative' };
      s.inquiries.unshift(q);
      return q;
    }),
  list: async () => (await readPractice()).state.inquiries.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  updateStatus: (id: string, status: InquiryStatus) => edit(id, (q) => void (q.status = status)),
  updateNote: (id, note) => edit(id, (q) => void (q.note = note.trim() || undefined)),
  updateScheduledTime: (id, time) => edit(id, (q) => void (q.scheduledTime = time.trim() || undefined)),
  update: (id, input) =>
    changePractice((s) => {
      const i = s.inquiries.findIndex((q) => q.id === id);
      if (i < 0) return false;
      const { createdAt, status, note, scheduledTime, sourceFirst, sourceLast } = s.inquiries[i];
      s.inquiries[i] = { ...input, id, createdAt, status, note, scheduledTime, sourceFirst, sourceLast };
      return true;
    }),
  delete: (id) =>
    changePractice((s) => {
      const before = s.inquiries.length;
      s.inquiries = s.inquiries.filter((q) => q.id !== id);
      return s.inquiries.length < before;
    })
};

// ── 연습 사진 ─────────────────────────────────────────────────────────

/** 서버 함수가 한 번에 받을 수 있는 크기(4.5MB) 안쪽 */
export const PRACTICE_FILE_MAX = 4 * 1024 * 1024;
const PIECE = 1_200_000; // 캐시 한 칸(2MB)에 들어가게 나눈다

export async function putPracticeFile(name: string, type: string, bytes: Buffer): Promise<void> {
  const pieces = Math.max(1, Math.ceil(bytes.length / PIECE));
  for (let i = 0; i < pieces; i++) {
    await put(`file:${name}:${i}`, bytes.subarray(i * PIECE, (i + 1) * PIECE).toString('base64'));
  }
  await put(`file:${name}`, JSON.stringify({ type, pieces }));
}

export async function getPracticeFile(name: string): Promise<{ type: string; bytes: Buffer } | null> {
  const head = await take(`file:${name}`);
  if (!head) return null;
  const { type, pieces } = JSON.parse(head) as { type: string; pieces: number };
  const parts = await Promise.all(Array.from({ length: pieces }, (_, i) => take(`file:${name}:${i}`)));
  if (parts.some((p) => p === null)) return null;
  return { type, bytes: Buffer.concat(parts.map((p) => Buffer.from(p!, 'base64'))) };
}
