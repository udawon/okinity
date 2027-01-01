import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
import { getGoogleReviews, googleReviewMax } from './google-reviews';

const review = (name: string, rating: number, text = '좋았어요') => ({
  rating,
  text: { text },
  authorAttribution: { displayName: name }
});
const answer = (reviews: unknown[]) =>
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ rating: 5, userRatingCount: reviews.length, reviews })));

describe('구글 후기', () => {
  beforeEach(() => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'k');
    vi.stubEnv('GOOGLE_PLACE_ID', 'p');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('네 개까지 보여 준다 — "후기 4개"라고 적고 하나를 빠뜨리지 않는다(2027-01-01 원님)', async () => {
    answer(['가', '나', '다', '라', '마'].map((n) => review(n, 5)));
    const data = await getGoogleReviews('ko', googleReviewMax('ko'));
    expect(data?.reviews.map((r) => r.authorName)).toEqual(['가', '나', '다', '라']);
  });

  it('영어·일본어는 셋 — 뒤쪽 후기의 구글 번역이 엉뚱하다', () => {
    expect([googleReviewMax('en'), googleReviewMax('ja')]).toEqual([3, 3]);
  });

  it('별점 4점 미만과 글 없는 후기는 빼고, 글은 고치지 않는다', async () => {
    answer([review('낮음', 3), review('글 없음', 5, ' '), review('넷', 4, '줄\n\n바꿈 👍'), review('다섯', 5)]);
    const data = await getGoogleReviews('ko', googleReviewMax('ko'));
    expect(data?.reviews.map((r) => [r.authorName, r.text])).toEqual([
      ['다섯', '좋았어요'],
      ['넷', '줄\n\n바꿈 👍']
    ]);
  });
});
