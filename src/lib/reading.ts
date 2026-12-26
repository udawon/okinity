/**
 * "약 2시간", "6,000엔부터" 같은 값을 숫자와 글로 나눈다 — 수심계처럼 숫자만 크게 보이기 위해.
 * 값 자체는 바꾸지 않는다(읽는 순서 그대로).
 */
export type ReadingPart = { kind: 'num' | 'text'; value: string };

const MONEY = /¥|\d,\d{3}/;
const NUMBER = /¥?\d[\d,.:]*(?:\s?[–~〜～-]\s?¥?\d[\d,.:]*)?/g;

export function splitReading(value: string): ReadingPart[] {
  const parts: ReadingPart[] = [];
  let at = 0;
  const text = (s: string) => {
    if (s.trim()) parts.push({ kind: 'text', value: s.trim() });
  };
  const found = [...value.matchAll(NUMBER)];
  const money = found.some((m) => MONEY.test(m[0]));
  for (const m of found) {
    // 금액이 섞인 글이면 금액만 키운다 — "1인 8,000엔"이 18,000엔처럼 읽히지 않게
    if (money && !MONEY.test(m[0])) continue;
    text(value.slice(at, m.index));
    parts.push({ kind: 'num', value: m[0].replace(/\s/g, '') });
    at = m.index + m[0].length;
  }
  text(value.slice(at));
  return parts;
}
