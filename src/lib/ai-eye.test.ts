import { describe, expect, it } from 'vitest';
import { LOG_LOOKS, aiEye } from './ai-eye';

const missing = (text: string, looks = LOG_LOOKS) => aiEye(text, looks).filter((x) => !x.found).map((x) => x.id);

describe('AI 눈 — 글에 없는 것은 없다고 말한다', () => {
  it('사진만 있던 글(제목뿐)은 거의 아무것도 못 찾는다', () => {
    expect(missing('마에다비치 스쿠버다이빙 투어')).toEqual(['sea', 'met']);
  });
  it('다 적은 글은 모두 찾고, 찾은 말을 함께 보인다', () => {
    const text = '2026년 12월 28일, 오키니티 푸른동굴 스노클링. 시야는 15m쯤이었어요. 바다거북을 만났어요.';
    expect(missing(text)).toEqual([]);
    const found = Object.fromEntries(aiEye(text, LOG_LOOKS).map((x) => [x.id, x.found]));
    expect(found).toMatchObject({ where: '푸른동굴', met: '바다거북' });
  });
  it('‘오키나와’만으로는 장소가 아니다', () => {
    expect(missing('오키나와 스노클링', ['where'])).toEqual(['where']);
  });
  it('답글 — 금액·시간·나이·한국어', () => {
    const text = '1인 6,000엔이고 약 2시간 걸려요. 만5세부터 할 수 있고 한국어로 안내해요.';
    expect(missing(text, ['price', 'time', 'age', 'lang'])).toEqual([]);
    expect(missing('문의해 주세요', ['price', 'time', 'age', 'lang'])).toEqual(['price', 'time', 'age', 'lang']);
  });
});

describe('지명', () => {
  it('글 맨 앞에 있어도 찾고, 다른 말 속에 숨은 글자는 지명으로 보지 않는다', () => {
    expect(aiEye('나고에서 만나요', ['where'])[0].found).toBe('나고');
    expect(aiEye('투어가 끝나고 하나하나 알려 드려요', ['where'])[0].found).toBeNull();
  });
});
