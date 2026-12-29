import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiReady, polishAsk, textOf, writeKnown } from './ai-write';

const reply = (text: string, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] });
const answer = (body: unknown, ok = true) =>
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AI 글쓰기 도움', () => {
  it('열쇠가 없으면 부르지 않는다', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(aiReady()).toBe(false);
    expect(await writeKnown(polishAsk('재료', '글'), '재료')).toBeNull();
  });
  it('AI가 지어낸 문장은 빠지고, 뺀 것을 알려 준다', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'k');
    answer(reply('푸른동굴에서 거북이를 만났어요. 수온은 25도로 따뜻했어요.'));
    const source = '푸른동굴 스노클링. 거북이';
    expect(await writeKnown(polishAsk(source, source), source)).toEqual({
      text: '푸른동굴에서 거북이를 만났어요.',
      removed: ['수온은 25도로 따뜻했어요.']
    });
  });
  it('모두 지어낸 글이거나, 거절·잘림·오류면 쓰지 않는다', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'k');
    answer(reply('케라마에서 고래를 봤어요.'));
    expect(await writeKnown(polishAsk('푸른동굴', '글'), '푸른동굴')).toBeNull();
    answer(reply('푸른동굴', 'max_tokens'));
    expect(await writeKnown(polishAsk('푸른동굴', '글'), '푸른동굴')).toBeNull();
    answer({}, false);
    expect(await writeKnown(polishAsk('푸른동굴', '글'), '푸른동굴')).toBeNull();
    expect(textOf(reply('', 'refusal'))).toBeNull();
  });
});
