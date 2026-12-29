import { describe, expect, it } from 'vitest';
import { freshWords, keepKnown, unknownFacts } from './fact-guard';

const source = '2026년 12월 28일 푸른동굴 스노클링 투어. 파도 잔잔. 시야 15m. 거북이 두 마리. 3명. 요금 6,000엔';

describe('사실 검사 — 우리가 적지 않은 것은 잡아낸다', () => {
  it('적은 것만 쓰면 걸리지 않는다', () => {
    expect(unknownFacts('푸른동굴에서 거북이 2마리를 만났어요. 시야는 15m였어요. 1인 6000엔.', source)).toEqual(['1']);
    expect(unknownFacts('푸른 동굴에서 바다거북을 만났어요. 바다는 고요했어요.', source)).toEqual([]);
  });
  it('숫자·장소·생물·바다 상태·자격·약속·이름을 잡는다', () => {
    const added = (s: string) => unknownFacts(s, source).length > 0;
    for (const s of [
      '수온은 25도였어요.',
      '케라마로 갔어요.',
      '니모도 만났어요.',
      '바람이 불었어요.',
      'PADI 강사가 함께해요.',
      '보험도 들어 있어요.',
      '오키나와 최고의 투어예요.',
      'Marine Club과 함께해요.',
      '다섯 분이 함께했어요.'
    ])
      expect(added(s), s).toBe(true);
  });
});

describe('걸린 문장만 빼고 나머지는 그대로 둔다', () => {
  it('소수점에서 문장을 자르지 않고, 줄바꿈을 지킨다', () => {
    const r = keepKnown('푸른동굴에 다녀왔어요. 수온은 24.5도였어요!\n\n거북이를 만났어요.', source);
    expect(r.text).toBe('푸른동굴에 다녀왔어요.\n\n거북이를 만났어요.');
    expect(r.removed).toEqual([{ sentence: '수온은 24.5도였어요!', why: ['24.5', '수온'] }]);
  });
});

describe('사실은 아니어도 적은 적 없는 말은 보여 준다', () => {
  it('새로 들어온 꾸밈말', () => {
    expect(freshWords('푸른동굴에서 환상적인 거북이를 만났어요', source)).toEqual(['환상적인']);
  });
});
