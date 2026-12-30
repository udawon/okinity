import { CREATURES, PLACES, groupsIn } from './sea-words';

/**
 * AI 눈 — 올리기 전에, 이 글만 읽은 AI가 무엇을 찾고 무엇을 못 찾는지 보여 준다. 순수 함수.
 * 읽힌 것은 글 속의 그 말을 함께 돌려줘, 왜 읽혔는지 눈으로 확인할 수 있다.
 */
export type EyeId = 'who' | 'what' | 'where' | 'when' | 'time' | 'price' | 'age' | 'lang' | 'swim' | 'sea' | 'met' | 'gear';

type Look = { label: string; missing: string; find: (text: string) => string | null };

const by = (re: RegExp) => (text: string) => re.exec(text)?.[0].trim() ?? null;
const word = (groups: string[][]) => (text: string) => {
  const words = ` ${text.replace(/\s/g, ' ')}`; // 앞에 빈칸을 둔 이름은 낱말의 처음에서만 맞는다(lib/sea-words)
  const names = groups.flatMap((g) => [...g].sort((a, b) => b.length - a.length).filter((n) => words.includes(n)).slice(0, 1)).map((n) => n.trim());
  return names.length ? names.join(', ') : null;
};

const LOOKS: Record<EyeId, Look> = {
  who: { label: '누가 하는 투어인지', missing: '‘오키니티’라는 이름이 없어요. 이름이 없으면 AI가 우리를 추천할 수 없어요.', find: by(/오키니티|OKINITY/i) },
  what: { label: '무슨 투어인지', missing: '투어 이름이 없어요. 스노클링·체험다이빙처럼 적어 주세요.', find: by(/스노클링|체험\s?다이빙|펀\s?다이빙|스쿠버\s?다이빙|다이빙|오픈워터|어드밴스드|라이센스|낚시|트롤링|요트|크루즈|크루징/) },
  where: { label: '어디서 하는지', missing: '장소가 없어요. ‘오키나와’만으로는 넓어서, 푸른동굴·케라마처럼 적어야 찾아요.', find: word(PLACES) },
  when: { label: '언제 이야기인지', missing: '날짜가 없어요.', find: by(/\d{4}년\s?\d{1,2}월(\s?\d{1,2}일)?|\d{1,2}월\s?\d{1,2}일/) },
  time: { label: '얼마나 걸리는지', missing: '걸리는 시간이 없어요.', find: by(/약?\s?\d+(\.\d+)?\s?(시간|분|일\s?코스|박)|\d일(?=[^\d월]|$)|종일|반나절/) },
  price: { label: '얼마인지', missing: '금액이 없어요. 물어본 사람에게는 숫자로 답해야 해요.', find: by(/[\d,]+\s?(엔|円|원)/) },
  age: { label: '몇 살부터인지', missing: '나이가 없어요.', find: by(/만?\s?\d{1,2}\s?(세|살)/) },
  lang: { label: '한국어로 되는지', missing: '한국어로 진행한다는 말이 없어요.', find: by(/한국어|한국말|한국인/) },
  swim: { label: '수영을 못해도 되는지', missing: '수영을 못하는 사람에게 해 줄 말이 없어요.', find: by(/수영[^.\n]{0,24}|구명조끼|라이프\s?자켓/) },
  gear: { label: '무엇이 들어 있는지', missing: '포함된 것이 없어요.', find: by(/장비[^.\n]{0,16}|포함[^.\n]{0,16}|미끼[^.\n]{0,10}/) },
  sea: { label: '그날 바다가 어땠는지', missing: '파도·시야·수온 가운데 하나라도 있으면, 날씨를 묻는 사람에게 이 글이 보여요.', find: by(/파도[^.,\n]{0,14}|시야[^.,\n]{0,12}|수온[^.,\n]{0,10}/) },
  met: { label: '무엇을 만났는지', missing: '만난 것이 없어요. ‘거북이 볼 수 있어?’라고 묻는 사람이 많아요.', find: word(CREATURES) }
};

/** 투어 기록에서 볼 것 — 이름·날짜는 글 화면이 늘 함께 보여 주므로 뺀다 */
export const LOG_LOOKS: EyeId[] = ['what', 'where', 'sea', 'met'];

export type EyeItem = { id: EyeId; label: string; found: string | null; missing: string };

/** 이 글만 읽고 — found 가 null 이면 AI도 못 찾는다. */
export function aiEye(text: string, looks: EyeId[]): EyeItem[] {
  return looks.map((id) => ({ id, label: LOOKS[id].label, missing: LOOKS[id].missing, found: LOOKS[id].find(text) }));
}
