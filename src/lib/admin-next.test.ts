import { describe, expect, it } from 'vitest';
import { nextTasks, type NextInput } from './admin-next';
import type { Inquiry } from './inquiries/types';
import type { BlogPost } from './blog';
import type { GeoCheck } from './geo-checks';

const inquiry = (p: Partial<Inquiry>): Inquiry => ({
  id: 'q', createdAt: '2026-12-29T00:00:00Z', name: '손님', contact: '010', status: 'tentative', ...p
});
const post = (p: Partial<BlogPost>): BlogPost => ({
  id: 'b', title: '', thumbnail: '', date: '2026-12-28', published: true, blocks: [], tourSlug: '', ...p
});
const check = (question: string, mentioned: boolean, checkedOn = '2026-12-09', platform = 'ChatGPT'): GeoCheck => ({
  id: question + platform + checkedOn, checkedOn, platform, question, mentioned, cited: false, recommended: false, createdAt: checkedOn
});
const base: NextInput = {
  today: '2026-12-29', hour: 18, inquiries: [], settlements: {}, posts: [], checks: [], answered: [], site: []
};
const kinds = (p: Partial<NextInput>) => nextTasks({ ...base, ...p }).map((t) => t.kind);

describe('지금 할 일 — 새 문의 → 투어 기록 → 빠진 질문', () => {
  it('셋이 다 있으면 문의가 맨 앞이다', () => {
    expect(
      kinds({
        inquiries: [
          inquiry({ id: 'new', date: '2027-01-07' }),
          inquiry({ id: 'done', status: 'confirmed', date: '2026-12-28', product: '스노클링 · 푸른동굴 스노클링' })
        ],
        checks: [check('오키나와 케라마 체험다이빙 투어 추천', false)]
      })
    ).toEqual(['inquiry', 'log', 'answer']);
  });

  it('문의는 가장 오래 기다린 손님부터', () => {
    const [t] = nextTasks({
      ...base,
      inquiries: [
        inquiry({ id: 'late', createdAt: '2026-12-29T03:00:00Z', date: '2027-01-02' }),
        inquiry({ id: 'early', createdAt: '2026-12-28T03:00:00Z', date: '2027-02-02' })
      ]
    });
    expect(t).toMatchObject({ kind: 'inquiry', inquiry: { id: 'early' }, more: 1 });
  });

  it('원하던 날짜가 지난 문의는 앞을 막지 않고 뒤에서 정리하게 한다', () => {
    const tasks = nextTasks({
      ...base,
      inquiries: [inquiry({ id: 'old', date: '2026-08-13', createdAt: '2026-08-01T00:00:00Z' })],
      checks: [check('오키나와 케라마 체험다이빙 투어 추천', false)]
    });
    expect(tasks.map((t) => t.kind)).toEqual(['answer', 'stale']);
  });
});

describe('투어 기록', () => {
  const toured = inquiry({ status: 'confirmed', date: '2026-12-28', people: 3, product: '스노클링 · 푸른동굴 스노클링' });
  it('"나중에"로 둔 글이 있으면 새로 쓰라고 하지 않고 그 글을 이어서 올리게 한다', () => {
    const draft = post({ id: 'b-later', tourSlug: 'blue-cave-snorkeling', published: false });
    const [task] = nextTasks({ ...base, inquiries: [toured], posts: [draft] });
    expect(task).toMatchObject({ kind: 'log', slug: 'blue-cave-snorkeling', draft: 'b-later' });
    // 같은 투어를 이미 올렸으면 남은 초안은 할 일이 아니다
    expect(kinds({ inquiries: [toured], posts: [draft, post({ tourSlug: 'blue-cave-snorkeling' })] })).not.toContain('log');
  });
  it('다녀온 투어에 글이 없으면 할 일, 있으면 아니다', () => {
    expect(kinds({ inquiries: [toured] })).toContain('log');
    expect(kinds({ inquiries: [toured], posts: [post({ tourSlug: 'blue-cave-snorkeling' })] })).not.toContain('log');
    // 같은 날 다른 투어 글은 이 투어의 기록이 아니다
    expect(kinds({ inquiries: [toured], posts: [post({ tourSlug: 'fun-dive' })] })).toContain('log');
  });
  it('오늘 투어는 끝났을 시간이 지나야 묻는다', () => {
    const today = { ...toured, date: '2026-12-29', scheduledTime: '10:00' };
    expect(kinds({ inquiries: [today], hour: 11 })).not.toContain('log');
    expect(kinds({ inquiries: [today], hour: 15 })).toContain('log');
  });
  it('사흘보다 오래된 투어는 조르지 않는다', () => {
    expect(kinds({ inquiries: [{ ...toured, date: '2026-12-20' }] })).not.toContain('log');
  });
});

describe('빠진 질문', () => {
  const q = '오키나와 케라마 체험다이빙 투어 추천';
  it('한 번도 안 나온 질문만, 답을 올렸으면 다시 묻지 않는다', () => {
    expect(kinds({ checks: [check(q, false)] })).toEqual(['answer']);
    expect(kinds({ checks: [check(q, false), check(q, true, '2026-12-09', 'Claude')] })).toEqual([]);
    expect(kinds({ checks: [check(q, false)], answered: [q] })).toEqual([]);
  });
  it('이달 기록이 없으면 물어볼 때', () => {
    expect(kinds({ checks: [check(q, true)], today: '2027-01-03' })).toEqual(['check']);
  });
});
