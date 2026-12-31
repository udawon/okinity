import { describe, expect, it } from 'vitest';
import { freshWords } from './fact-guard';
import { answerPrompt, cleanReply, polishPrompt, takeReply } from './polish';
import { emptyLog, logSource, logText } from './tour-log';

const words = '물 무서워하던 분이 마지막엔 먼저 들어가심. 사진 찍을때 웃느라 물 먹음ㅋㅋ';
const log = { ...emptyLog('2026-12-20', 'blue-cave-snorkeling'), places: ['푸른동굴'], wave: '잔잔했어요' as const, sight: 20, temp: 22, met: ['거북이', '열대어'], words };
const draft = logText(log);
const source = `${logSource(log)}\n${words}\n${draft}`;
// 2026-12-30 실제 Gemini가 돌려준 글
const real = [
  '2026년 12월 20일, 푸른동굴 스노클링을 진행했어요. 파도는 잔잔했고 시야는 20m쯤이었어요. 수온은 22도였어요. 이날 거북이와 열대어를 만났어요.',
  '물을 무서워하던 분이 마지막엔 먼저 들어가셨어요. 사진을 찍을 때는 웃느라 물을 먹었어요.'
].join('\n\n');

describe('Gemini에 붙여 넣을 글', () => {
  it('다듬을 글과 지킬 것을 함께 담는다', () => {
    const p = polishPrompt(source, draft);
    expect(p).toContain(draft);
    expect(p).toContain('적힌 사실만');
    expect(p.split(words).length).toBe(2); // 같은 글을 두 번 보내지 않는다
  });
  it('본인이 글을 고쳐 적었으면 고른 것도 함께 보낸다', () => {
    expect(polishPrompt(source, '손님들이 많이 웃은 날이에요.')).toContain('[고른 것]');
  });
  it('답 쓰기에는 물음과 사이트에 적힌 사실, 쓰던 답이 들어간다', () => {
    const p = answerPrompt('몇 살부터 할 수 있나요?', '나이는 만 6세부터예요.', '');
    expect(p).toContain('[물음] 몇 살부터 할 수 있나요?');
    expect(p).toContain('나이는 만 6세부터예요.');
    expect(p).toContain('가격을 묻지 않았으면 요금은 쓰지 마세요');
    expect(p).not.toContain('[지금까지 쓴 답]');
    expect(answerPrompt('물음', '사실', '쓰던 답')).toContain('쓰던 답');
  });
});

describe('Gemini에서 복사해 온 글', () => {
  it('실제로 돌려준 글은 그대로 들어간다', () => {
    expect(takeReply(real, source, words)).toEqual({ text: real, removed: [] });
  });
  it('말끝과 조사만 바뀐 말은 "적은 적 없는 말"로 짚지 않는다', () => {
    expect(freshWords(real, source)).toEqual([]);
    expect(freshWords('산을 보고 돌고래도 만났어요.', '산호와 돌')).toEqual(['산을', '보고', '돌고래도']);
  });
  it('숫자에 붙은 세는 말은 짚지 않는다', () => {
    expect(freshWords('만 5세부터 58세까지예요. 거북이가 바로 옆까지 왔어요.', '만5세 ~ 만58세. 거북이가 바로 옆까지 왔다')).toEqual([]);
  });
  it('앞뒤 인사와 꾸밈 표시는 떼어 낸다', () => {
    const wrapped = `네, 다듬은 글입니다:\r\n\r\n**${real.split('\n\n')[0]}**\r\n\r\n---\r\n\r\n> ${real.split('\n\n')[1]}\r\n\r\n더 짧게 줄여 드릴까요?`;
    expect(cleanReply(wrapped)).toBe(real);
    expect(cleanReply('```\n글이에요.\n```')).toBe('글이에요.');
  });
  it('본인 글이 물음으로 끝나거나 콜론을 써도 지우지 않는다', () => {
    expect(cleanReply('준비물: 수건이에요.\n\n다음엔 어디로 갈까요?')).toBe('준비물: 수건이에요.\n\n다음엔 어디로 갈까요?');
  });
  it('지어낸 문장은 빼고 무엇을 뺐는지 알려 준다', () => {
    const res = takeReply(`${real} 픽업은 무료예요.`, source, words);
    expect(res).toEqual({ text: real, removed: ['픽업은 무료예요.'] });
  });
  it('본인이 적은 말이 사라졌으면 되돌려 붙인다', () => {
    const res = takeReply(real.split('\n\n')[0], source, words);
    expect('text' in res && res.text).toContain(words);
  });
  it('지시문을 그대로 붙였거나, 비었거나, 엉뚱한 글이면 넣지 않는다', () => {
    expect(takeReply(polishPrompt(source, draft), source, words)).toHaveProperty('error');
    expect(takeReply(answerPrompt('물음', '사실', ''), '사실', '')).toHaveProperty('error');
    expect(takeReply('  \n', source, words)).toHaveProperty('error');
    expect(takeReply('https://okinity.com/ko', source, words)).toHaveProperty('error');
    expect(takeReply('케라마에서 고래를 봤어요.', source, words)).toHaveProperty('error');
  });
});
