import { describe, expect, it } from 'vitest';
import { matchAsk, needsAi, suggestAsks, type AskItem } from './ask-match';
import { STARTERS } from './faq-starters';

const items: AskItem[] = STARTERS.map(({ ask, answer, tours }) => ({ ask, answer, tours }));
const CAVE = 'blue-cave-dive';
const SNORKEL = 'blue-cave-snorkeling';

/** 바로 답한 물음, 또는 되물은 물음들, 또는 모름 */
const got = (q: string, tour?: string) => {
  const m = matchAsk(q, items, tour);
  if (m.kind === 'answer') return m.item.ask;
  if (m.kind === 'near') return m.items.map((i) => i.ask);
  return m.kind;
};

describe('matchAsk — 손님 말로 물어도 올려 둔 답을 찾는다', () => {
  it.each([
    ['비오면 어떡해요?', '비가 오면 투어는 어떻게 되나요?'],
    ['우천시 취소되나요', '비가 오면 투어는 어떻게 되나요?'],
    ['그날 비 온다는데 진행하나요', '비가 오면 투어는 어떻게 되나요?'],
    ['태풍 오면요?', '태풍이 오면 취소할 수 있나요?'],
    ['눈이 나쁜데 렌즈 껴도 되나요?', '안경을 쓰는데 괜찮나요?'],
    ['도수 있는 물안경 있나요', '안경을 쓰는데 괜찮나요?'],
    ['주차장 있어요?', '주차할 수 있나요?'],
    ['렌터카로 가도 되나요', '주차할 수 있나요?'],
    ['임산부도 가능한가요', '임신 중이거나 지병이 있어도 할 수 있나요?'],
    ['천식이 있는데 괜찮을까요', '임신 중이거나 지병이 있어도 할 수 있나요?'],
    ['일본어 못해도 되나요', '일본어를 못해도 괜찮나요?'],
    ['한국어로 진행하나요?', '일본어를 못해도 괜찮나요?'],
    ['전날 술 마셔도 되나요?', '투어 전날 술을 마셔도 되나요?'],
    ['예약금은 언제 돌려받아요?', '예약금은 언제 돌려받나요?'],
    ['예약금 언제 환불돼요', '예약금은 언제 돌려받나요?'],
    ['환불 규정이 어떻게 돼요', '취소하면 예약금은 얼마나 돌려받나요?'],
    ['3일 전에 취소하면 얼마 돌려줘요?', '취소하면 예약금은 얼마나 돌려받나요?'],
    ['지각하면 어떻게 돼요', '집합 시간에 늦으면 어떻게 되나요?'],
    ['다음날 비행기 타도 되나요', '다이빙한 날 비행기를 타도 되나요?'],
    ['끝나고 씻을 곳 있나요', '투어가 끝나고 샤워할 수 있나요?'],
    ['예약금 언제 입금해요', '예약은 언제 확정되나요?'],
    ['물공포증 있어요', '물이 무서운데 괜찮을까요?'],
    ['배에 화장실 있나요', '배에 화장실이 있나요?'],
    ['비 많이 오면 환불되나요', '비가 오면 투어는 어떻게 되나요?'],
    ['고혈압인데 약 먹고 있어요', '임신 중이거나 지병이 있어도 할 수 있나요?'],
    ['자격증 따는데 얼마나 걸려요', '자격증을 따는 데 며칠 걸리나요?'],
    ['차 가져가도 돼요?', '주차할 수 있나요?'],
    ['우리 팀만 타나요', '다른 팀과 함께 하나요?'],
    ['둘이서만 하고 싶어요', '다른 팀과 함께 하나요?'],
    ['예약금 어디로 보내요', '예약은 언제 확정되나요?'],
    ['고프로 가져가도 되나요', '고프로 같은 제 카메라를 써도 되나요?'],
    ['액션캠 써도 돼요?', '고프로 같은 제 카메라를 써도 되나요?'],
    ['날짜 변경 가능한가요', '예약 날짜를 바꿀 수 있나요?'],
    ['일정 바꾸고 싶어요', '예약 날짜를 바꿀 수 있나요?'],
    ['카드 결제 되나요?', '투어 요금은 어떻게 내나요?'],
    ['원화로 내도 되나요', '투어 요금은 어떻게 내나요?'],
    ['집합장소 어디예요', '어디에서 모이나요?'],
    ['푸른동굴 어디서 만나요', '어디에서 모이나요?'],
    ['물 주나요?', '마실 물을 주나요?'],
    ['물에 못 뜨는데 스노클링 돼요?', '수영을 못해도 스노클링할 수 있나요?'],
    ['다이빙 자격증 없는데 되나요', '자격증이 없어도 다이빙할 수 있나요?'],
    ['잡은 고기 먹을 수 있어요?', '잡은 물고기는 가져갈 수 있나요?'],
    ['오픈워터 며칠 걸려요?', '자격증을 따는 데 며칠 걸리나요?'],
    ['케라마 혼자 가능?', '케라마 투어는 혼자서도 갈 수 있나요?'],
    ['펀다이빙 장비 대여되나요', '펀다이빙에 장비가 포함되나요?'],
    // 2026-12-31 포뇨강사가 알려 준 것
    ['체험다이빙 몇 미터까지 들어가요?', '체험다이빙은 몇 m까지 내려가나요?'],
    ['케라마 다이빙 수심이 어떻게 돼요', '체험다이빙은 몇 m까지 내려가나요?'],
    ['체험다이빙 얼마나 깊이 들어가나요', '체험다이빙은 몇 m까지 내려가나요?'],
    ['체험다이빙 강사님 한 분이 몇 명 데리고 들어가요?', '체험다이빙은 강사 한 명이 몇 명을 맡나요?'],
    ['체험다이빙 강사 1명당 몇 명이에요', '체험다이빙은 강사 한 명이 몇 명을 맡나요?'],
    ['체험다이빙 연습하고 들어가나요', '체험다이빙은 들어가기 전에 연습하나요?'],
    ['체험다이빙 바로 잠수해요? 연습 없이?', '체험다이빙은 들어가기 전에 연습하나요?'],
    ['케라마 끝나고 샤워 돼요?', '투어가 끝나고 샤워할 수 있나요?'],
    ['스노클링 애만 들어가도 돼요?', '아이는 부모님과 꼭 함께 들어가야 하나요?'],
    ['스노클링 부모도 같이 들어가야 하나요', '아이는 부모님과 꼭 함께 들어가야 하나요?'],
    ['초등학생 혼자 스노클링 돼요?', '아이는 부모님과 꼭 함께 들어가야 하나요?'],
    ['다이빙 안 하는 사람도 배에 탈 수 있나요', '물에 안 들어가고 배에만 타도 되나요?'],
    ['엄마는 배에만 타고 있어도 돼요?', '물에 안 들어가고 배에만 타도 되나요?'],
    ['남편은 물에 안 들어가고 구경만 해도 되나요', '물에 안 들어가고 배에만 타도 되나요?'],
    ['럭셔리 요트 몇 명까지 타요?', '럭셔리 요트에는 몇 명까지 탈 수 있나요?'],
    ['요트 정원이 어떻게 되나요', '럭셔리 요트에는 몇 명까지 탈 수 있나요?'],
    ['5종낚시 뭐 잡아요?', '6시간 5종낚시에서는 어떤 물고기를 잡나요?'],
    ['5종낚시 어종이 뭐예요', '6시간 5종낚시에서는 어떤 물고기를 잡나요?']
  ])('%s', (q, ask) => expect(got(q)).toBe(ask));

  it('투어마다 답이 다르면 되묻는다', () => {
    const r = got('몇 살부터 돼요?');
    expect(r).toContain('아이는 몇 살부터 스노클링할 수 있나요?');
    expect(r).toContain('체험다이빙은 몇 살부터 할 수 있나요?');
  });

  it('보고 있는 투어의 답을 먼저 준다', () => {
    expect(got('몇 살부터 돼요?', CAVE)).toBe('체험다이빙은 몇 살부터 할 수 있나요?');
    expect(got('몇 살부터 돼요?', SNORKEL)).toBe('아이는 몇 살부터 스노클링할 수 있나요?');
  });

  it('다이빙과 낚시의 준비물이 다르니 어디서 묻는지를 본다', () => {
    for (const q of ['준비물 알려주세요', '뭐 가져가야돼요?']) {
      expect(got(q)).toEqual(['무엇을 챙겨 가면 되나요?', '낚시 갈 때 무엇을 챙겨 가나요?']);
      expect(got(q, SNORKEL)).toBe('무엇을 챙겨 가면 되나요?');
      expect(got(q, 'trial-fishing-4h')).toBe('낚시 갈 때 무엇을 챙겨 가나요?');
    }
  });

  it('펀다이빙만 장비가 빠지니 장비를 물으면 되묻는다', () => {
    expect(got('장비 대여비 따로 있나요')).toEqual(['장비는 따로 빌려야 하나요?', '펀다이빙에 장비가 포함되나요?']);
    expect(got('장비 대여비 따로 있나요', SNORKEL)).toBe('장비는 따로 빌려야 하나요?');
  });

  it('손님이 말하지 않은 투어의 답은 바로 내밀지 않고 되묻는다', () => {
    const kerama = '케라마 투어는 몇 시에 시작해서 몇 시에 끝나나요?';
    expect(matchAsk('몇시까지 가야해요?', items)).toEqual({ kind: 'time', tours: [] });
    expect(matchAsk('몇 시간 걸려요?', items, SNORKEL)).toEqual({ kind: 'time', tours: [SNORKEL] });
    expect(got('몇시까지 가야해요?', 'kerama-dive')).toBe(kerama);
    expect(got('케라마는 몇시까지 가야해요?')).toBe(kerama);
    expect(got('맥주병인데 괜찮나요')).toEqual(['수영을 못해도 스노클링할 수 있나요?']);
    expect(got('맥주병인데 괜찮나요', SNORKEL)).toBe('수영을 못해도 스노클링할 수 있나요?');
    expect(got('프로포즈 하고 싶어요')).toEqual(['요트에서 기념일이나 프러포즈를 준비할 수 있나요?']);
  });

  it('새로 받은 답도 다른 투어의 것이면 바로 내밀지 않는다', () => {
    expect(got('몇 미터까지 내려가요?', CAVE)).toBe('체험다이빙은 몇 m까지 내려가나요?');
    expect(got('몇 명까지 타요?', 'luxury-yacht-cruise')).toBe('럭셔리 요트에는 몇 명까지 탈 수 있나요?');
    // 스노클링은 가이드 한 명에 8명, 낚싯배는 14명 — 체험다이빙·요트의 수를 답하면 틀린다
    for (const [q, tour] of [['몇 명까지 돼요?', SNORKEL], ['가이드 한 명이 몇 명 맡아요?', SNORKEL], ['몇 명까지 타요?', 'trial-fishing-4h'], ['펀다이빙은 몇 미터까지 가요?', undefined], ['오픈워터는 몇 미터까지 내려가요?', undefined], ['어떤 물고기 잡아요?', 'biggame-trolling-8h']] as const)
      expect(matchAsk(q, items, tour).kind, q).not.toBe('answer');
    // 혼자 오는 것과 "강사 한 명"은 다르다
    expect(got('푸른동굴 한 명도 되나요')).toBe('혼자서도 참여할 수 있나요?');
    // 낚시 전체를 물었는데 5종낚시의 답만 하지 않는다. 보는 물고기는 잡는 물고기가 아니다
    expect(matchAsk('낚시하면 무슨 물고기 잡혀요?', items).kind).toBe('near');
    expect(got('오늘 어떤 물고기 볼 수 있어요?')).toBe('none');
    // 부모님과 함께 온다는 말이 어린이 이야기는 아니다
    expect(got('엄마랑 같이 가는데 엄마 60살이에요')).not.toBe('아이는 부모님과 꼭 함께 들어가야 하나요?');
    expect(got('친구들끼리만 하고 싶어요')).not.toBe('아이는 부모님과 꼭 함께 들어가야 하나요?');
    // 나이를 묻는 것은 나이로
    expect(got('아이도 스노클링 할 수 있나요?')).toBe('아이는 몇 살부터 스노클링할 수 있나요?');
  });

  it('투어 이름을 말하면 보고 있는 투어보다 그 말을 따른다', () => {
    expect(got('체험다이빙은 몇 살부터예요?', SNORKEL)).toBe('체험다이빙은 몇 살부터 할 수 있나요?');
  });
});

describe('matchAsk — 답이 없는 것은 모른다고 한다', () => {
  it.each([
    '보험 들어 있나요?',
    '호텔로 픽업 와주나요',
    '오늘 바다 상태 어때요?',
    '생리 중인데 해도 되나요',
    '수온이 몇 도예요?',
    '거북이 볼 수 있나요?',
    '비자 필요해요?',
    '강아지 데려가도 되나요',
    '선물 주나요?',
    '문신 있어도 되나요',
    'ㅁㄴㅇㄹ',
    'wifi 있어요?',
    '허리디스크 있어요',
    '화장 해도 되나요',
    '렌터카 없이 갈 수 있나요',
    '겨울에 춥지 않나요',
    '출국 당일 오전 스노클링 가능한가요',
    '수영 못하는데 체험다이빙 가능한가요',
    '펀다이빙 하려면 자격증 필요한가요'
  ])('%s', (q) => expect(got(q)).toBe('none'));
});

describe('matchAsk — 요금과 날짜는 볼 수 있는 화면으로', () => {
  it('요금은 금액을 말하지 않고 그 투어 화면으로 보낸다', () => {
    expect(matchAsk('스노클링 얼마예요?', items)).toEqual({ kind: 'price', tours: [SNORKEL] });
    expect(matchAsk('요트 빌리는데 얼마', items).kind).toBe('price');
    expect(matchAsk('가격이 궁금해요', items)).toEqual({ kind: 'price', tours: [] });
    expect(matchAsk('가격이 궁금해요', items, CAVE)).toEqual({ kind: 'price', tours: [CAVE] });
    expect(matchAsk('케라마 요금 알려주세요', items, CAVE)).toEqual({ kind: 'price', tours: ['kerama-dive'] });
  });
  it('날짜와 예약 방법은 예약 화면으로', () => {
    for (const q of ['1월 5일 예약 가능한가요?', '내일 자리 있어요?', '예약 어떻게 해요?']) {
      expect(matchAsk(q, items).kind).toBe('date');
    }
  });
  it('인사에는 인사로', () => {
    expect(matchAsk('안녕하세요', items).kind).toBe('hello');
    expect(matchAsk('감사합니다!', items).kind).toBe('thanks');
  });
  it('사람을 찾으면 포뇨강사에게', () => {
    expect(matchAsk('연락처 알려주세요', items).kind).toBe('human');
    expect(matchAsk('제 예약 취소해 주세요', items).kind).toBe('human');
    expect(matchAsk('예약 날짜 변경 부탁드려요', items).kind).toBe('human');
    expect(matchAsk('예약 취소하면 환불돼요?', items).kind).toBe('answer');
    expect(matchAsk('1박2일 낚시는 어디서 자요?', items).kind).not.toBe('answer');
    expect(matchAsk('체험다이빙은 몇 시 출발이에요?', items).kind).not.toBe('answer');
    expect(matchAsk('자격증 유효기간 있어요?', items).kind).not.toBe('answer');
    expect(matchAsk('무서우면 중간에 그만둬도 돼요?', items).kind).not.toBe('answer');
    expect(matchAsk('담배 피워도 되나요?', items).kind).not.toBe('answer');
    // 배에서 마시는 것은 다른 이야기다
    expect(matchAsk('배에서 맥주 마셔도 되나요?', items, 'trial-fishing-4h').kind).not.toBe('answer');
    // 김이 서리는 것은 안경 이야기가 아니다
    expect(matchAsk('물안경에 김 서리면 어떡해요', items).kind).toBe('none');
  });
});

it('예약금이 얼마인지는 올린 답에 없다 — 환불 답을 바로 내밀지 않는다', () => {
  expect(matchAsk('예약금은 얼마예요', items).kind).not.toBe('answer');
});

describe('어드민에서 직접 적은 물음', () => {
  const mine: AskItem = { ask: '강아지와 함께 갈 수 있나요?', answer: '아니요.', tours: [SNORKEL] };
  it('미리 알지 못한 말도 찾는다', () => {
    const m = matchAsk('강아지 데려가도 되나요', [...items, mine]);
    expect(m).toEqual({ kind: 'answer', item: mine });
  });
  it('물음을 그대로 적으면 언제나 그 답', () => {
    for (const i of items) expect(got(i.ask)).toBe(i.ask);
  });
  it('올린 답이 없으면 모른다고 한다', () => expect(matchAsk('비 오면요?', []).kind).toBe('none'));
});

describe('suggestAsks — 다음에 눌러 볼 물음', () => {
  it('보고 있는 투어의 것부터, 이미 본 것은 빼고', () => {
    const first = suggestAsks(items, [], CAVE, 3);
    expect(first).toHaveLength(3);
    expect(first.every((i) => i.tours.includes(CAVE))).toBe(true);
    expect(suggestAsks(items, [first[0].ask], CAVE, 3).map((i) => i.ask)).not.toContain(first[0].ask);
  });
});

describe('needsAi — 올려 둔 답이 있으면 AI를 부르지 않는다', () => {
  it.each([
    ['비가 오면 어떻게 돼요?', false],
    ['스노클링 얼마예요', false],
    ['내일 예약돼요?', false],
    ['전화번호 알려주세요', false],
    ['몇 시간 걸려요?', false], // 어떤 투어인지부터 되묻는다
    ['스노클링 몇 시간 걸려요?', true],
    ['물안경에 김 서리면 어떡해요', true]
  ])('%s → %s', (q, ai) => expect(needsAi(matchAsk(q, items))).toBe(ai));
});
