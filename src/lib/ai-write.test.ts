import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiReady, askClaude, readerAsk, textOf } from './ai-write';

const reply = (text: string, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] });
const answer = (body: unknown, ok = true) =>
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('이 답만 읽은 AI에게 물어보기', () => {
  const ask = readerAsk('몇 살부터 되나요?', '오키니티 푸른동굴 스노클링');
  it('열쇠가 없으면 부르지 않는다', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(aiReady()).toBe(false);
    expect(await askClaude(ask)).toBeNull();
  });
  it('글만 돌려주고, 거절·잘림·오류면 쓰지 않는다', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'k');
    answer(reply('글에 없어요: 나이'));
    expect(await askClaude(ask)).toBe('글에 없어요: 나이');
    answer(reply('글', 'max_tokens'));
    expect(await askClaude(ask)).toBeNull();
    answer({}, false);
    expect(await askClaude(ask)).toBeNull();
    expect(textOf(reply('', 'refusal'))).toBeNull();
  });
});
