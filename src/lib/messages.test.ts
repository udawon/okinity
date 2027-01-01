import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import ja from '../../messages/ja.json';
import ko from '../../messages/ko.json';

/** 화면 문구 세 벌(ko/en/ja) — 빠진 문구와, 뜻이 거꾸로 되기 쉬운 메디컬 체크를 지킨다. */
type Flat = Record<string, string>;
function flatten(node: unknown, path = '', out: Flat = {}): Flat {
  if (typeof node === 'string') out[path] = node;
  else if (node && typeof node === 'object')
    for (const [k, v] of Object.entries(node)) flatten(v, path ? `${path}.${k}` : k, out);
  return out;
}
const all = { ko: flatten(ko), en: flatten(en), ja: flatten(ja) };
/** 끼워 넣는 값의 이름 — 단수·복수 갈래의 글자({n, plural, one {person} …}의 person)는 값이 아니라 뺀다. */
const slots = (s: string) =>
  [...new Set([...s.matchAll(/(?<!(?:one|other|zero|two|few|many|=\d+)\s*)\{(\w+)\s*[,}]/g)].map((m) => m[1]))].sort();
const tags = (s: string) => [...s.matchAll(/<\/?\w+>/g)].map((m) => m[0]).sort();

describe('화면 문구 — 세 언어가 짝이 맞는다', () => {
  it.each(['en', 'ja'] as const)('%s: 키·끼워 넣는 값·굵은 글씨 표시가 한국어와 같다', (l) => {
    expect(Object.keys(all[l]).sort()).toEqual(Object.keys(all.ko).sort());
    for (const [k, v] of Object.entries(all.ko)) {
      expect(slots(all[l][k]), k).toEqual(slots(v));
      expect(tags(all[l][k]), k).toEqual(tags(v));
    }
  });
  it.each(['en', 'ja'] as const)('%s: 한글이 남아 있지 않다', (l) => {
    // 언어 고르기의 "한국어"는 그 언어 이름 그대로 적는다
    const left = Object.entries(all[l]).filter(([, v]) => /[가-힣]/.test(v.replace(/한국어/g, '')));
    expect(left).toEqual([]);
  });
});

describe('메디컬 체크 — 항목이 "…없습니다"이니 단추는 "모두 맞다"여야 한다', () => {
  it('한국어도 "해당"으로 묻지 않는다 — "병력이 없습니다"에 "해당 없음"이면 병력이 있다는 말이 된다', () => {
    const items = Object.entries(all.ko).filter(([k]) => /^medical\.groups\.\d+\.items/.test(k));
    expect(items.length).toBeGreaterThan(15);
    for (const [k, v] of items) expect(v, k).toMatch(/(없습니다|않습니다)/);
    for (const k of ['noneApply', 'intro1', 'intro3']) expect(all.ko[`medical.${k}`], k).not.toMatch(/해당/);
    // 원님이 고른 문구(2027-01-01). 무엇이 "이상 없다"는 것인지는 안내가 "사실"로 못 박는다
    expect(all.ko['medical.noneApply']).toBe('모두 확인했고, 이상 없습니다');
    expect(all.ko['medical.intro1']).toContain('사실과 다르면');
    expect(all.ko['medical.intro3']).toContain('모두 사실이면');
  });
  it('영어·일본어 단추가 "해당 없음"이라고 말하지 않는다(뜻이 거꾸로 된다)', () => {
    for (const k of ['noneApply', 'intro1', 'intro3']) {
      expect(all.en[`medical.${k}`]).not.toMatch(/none|do(es)? not apply|any item below applies/i);
      expect(all.ja[`medical.${k}`]).not.toMatch(/該当(しません|なし)|一つでも該当する/);
    }
    expect(all.en['medical.noneApply']).toMatch(/true/);
    expect(all.ja['medical.noneApply']).toMatch(/その通り/);
  });
});

describe('스쿠버다이빙에서 숨을 참으라고 하지 않는다', () => {
  it('어느 언어에도 "숨을 멈추고"가 없다', () => {
    expect(Object.values(all.ko).join('\n')).not.toMatch(/숨을 (멈추|참)/);
    expect(Object.values(all.en).join('\n')).not.toMatch(/hold your breath/i);
    expect(Object.values(all.ja).join('\n')).not.toMatch(/息を止め/);
  });
});
