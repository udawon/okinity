/**
 * AI를 부르는 횟수 — 한 사람이 분에 10번·하루 40번, 서버 하나가 하루 400번까지. 순수 모듈.
 * 서버가 여럿이면 저마다 따로 세므로 어림이다. 돈의 진짜 울타리는 Anthropic 콘솔의 월 한도에 둔다.
 */
export const LIMIT = { minute: 10, day: 40, all: 400 } as const;

export function createLimiter(limit: { minute: number; day: number; all: number } = LIMIT) {
  let today = '';
  let all = 0;
  let people = new Map<string, { day: number; minute: number; at: number }>();
  /** 불러도 되면 세고 true */
  return (who: string, now: number): boolean => {
    const day = new Date(now).toISOString().slice(0, 10);
    if (day !== today) {
      today = day;
      all = 0;
      people = new Map();
    }
    const p = people.get(who) ?? { day: 0, minute: 0, at: now };
    if (now - p.at >= 60_000) Object.assign(p, { minute: 0, at: now });
    if (all >= limit.all || p.day >= limit.day || p.minute >= limit.minute) return false;
    all += 1;
    p.day += 1;
    p.minute += 1;
    people.set(who, p);
    return true;
  };
}
