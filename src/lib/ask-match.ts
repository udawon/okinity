import { TOUR_CATALOG } from './tour';

/**
 * 고래상어에게 물어보기 — 손님이 쓴 말로 어드민에 올려 둔 답(lib/faq)을 찾는다.
 * 글을 새로 짓지 않는다: 올린 답을 그대로 보이거나, 비슷한 물음을 되묻거나, 모른다고 한다.
 * 물은 것 가운데 하나라도 답에 없으면 바로 답하지 않는다(엉뚱한 답을 자신 있게 하는 것이 가장 나쁘다). 순수 모듈.
 */
export type AskItem = { ask: string; answer: string; tours: string[] };

export type AskMatch =
  | { kind: 'answer'; item: AskItem }
  /** 비슷하거나, 투어마다 답이 다른 물음들 — 손님이 고른다. sure: 이 가운데 답이 있는 것이 분명하다 */
  | { kind: 'near'; items: AskItem[]; sure: boolean }
  /** 요금 — 금액은 말하지 않고 투어 화면으로. 비어 있으면 어떤 투어인지 되묻는다 */
  | { kind: 'price'; tours: string[] }
  /** 걸리는 시간·출발 시간 — 이것도 투어마다 달라 투어 화면에 적혀 있다 */
  | { kind: 'time'; tours: string[] }
  | { kind: 'date' }
  /** 사람과 이야기하고 싶다 */
  | { kind: 'human' }
  | { kind: 'hello' }
  | { kind: 'thanks' }
  | { kind: 'none' };

/** 띄어쓰기를 저마다 다르게 하므로 붙여서 본다 */
const flat = (s: string) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, '');

/**
 * 같은 뜻의 다른 말들. 답이 없는 주제(픽업·보험·오늘 바다…)도 적어 둔다 —
 * 그래야 "고프로 가져가도 되나요"에 준비물 답을 내밀지 않는다.
 */
const TOPICS: Record<string, RegExp> = {
  fear: /무서|무섭|겁이|겁나|겁많|공포/,
  novice: /처음|초보|안해봤|안해봐|못해봤|해본적|한번도|할줄/,
  swim: /수영(?!복)|헤엄|맥주병|(물에|물에서)(못|안)(뜨|떠)/,
  age: /몇살|나이|연령|아이|아기|애기|애들|아들|딸|자녀|어린이|초등|중학생|유아|\d+살|만?\d+세|\d+대|부모님|어머니|아버지|할머니|할아버지|어르신|고령|노인/,
  rain: /(?<![준장경용낚])비(가|도|는)?(많이|계속|조금|살짝)?(오|와|온|올|내리)|우천|장마|(?<!사)비(면|때문)|비소식|날씨|기상/,
  typhoon: /태풍|지진|해일|악천후/,
  bring: /준비물|(뭐|뭘|무엇|무얼|따로)(를|을)?준비|챙겨|챙길|챙기|(?<!차)(?<!차를)가져가|가져와|가져오|가지고가|들고가|지참|수영복|래쉬가드|래시가드|수건|갈아입을|입고가|뭐입/,
  gear: /장비|대여|렌탈|빌려|빌릴|슈트|수트|오리발|구명조끼|도구|낚싯대|낚시대/,
  glasses: /(?<!물)안경|도수|렌즈|시력|도수|눈이?(나쁘|나빠|안좋)|근시|난시/,
  photo: /사진|촬영|찍어|동영상|수중영상/,
  myCamera: /고프로|액션캠|카메라|방수팩|핸드폰|휴대폰|드론|셀카/,
  alone: /(?<!학생|아이|애|아이들|애들|어린이)혼자|1인(?!당)|(?<!강사님?|가이드|선생님|중)한명(?!당|이몇)|혼여|나홀로|단독참여/,
  others: /다른팀|다른사람|모르는사람|다른손님|합류|프라이빗|우리만|저희만|우리끼리|저희끼리|우리팀|일행만|둘이서만|둘만|단독(?!참여)/,
  flight: /비행기|항공|출국|귀국|공항/,
  health: /임신|임산부|지병|질환|질병|천식|심장|당뇨|고혈압|간질|공황/,
  stop: /그만|포기|중간에|도중에/,
  fog: /김이?(서|껴|낌|끼)|뿌옇|습기/,
  /** 메디컬 항목에 있는지 우리가 판단하지 않는다 — 강사에게 */
  bodyAsk: /생리|비염|중이염|감기|코로나|수술|허리|디스크|골절|깁스|이퀄|귀가아|약을?먹|복용|문신|타투|라섹|라식|보청기|장애/,
  pressure: /혈압/,
  refund: /취소|환불|위약|노쇼|돌려받|돌려줘|돌려주/,
  deposit: /예약금|보증금|선금/,
  depositAmount: /예약금[은이]?(얼마(?!나)|몇)/,
  depositWhen: /(예약금|환불).{0,3}언제.{0,4}(돌려|환불|들어|받|되|돼)|언제.{0,4}(돌려|환불)/,
  confirm: /입금|계좌|확정|어디로보내/,
  late: /늦으|늦어|늦을|늦게도착|지각/,
  parking: /주차|렌터카|렌트카|차가지고|차로가|차를?(가져|타고|몰고|끌고)|자가용/,
  shower: /샤워|씻|탈의/,
  toilet: /화장실/,
  clock: /몇시(?!간)|언제시작|언제끝|끝나는시간|시작시간/,
  howLong: /며칠|몇일|(?<!유효)기간|몇시간|소요시간|얼마나걸|종일/,
  license: /자격증|라이센스|라이선스|c카드|padi/,
  noLicense: /(자격증|라이센스|라이선스)[이가은는]?(없|필요)/,
  benefit: /할인|혜택|재방문|쿠폰/,
  catch: /잡은|물고기(는|를)?가져/,
  noCatch: /못잡|안잡히|허탕|노히트/,
  course: /코스|행선지|어디로가(?!면|야)|포인트/,
  party: /기념일|프로포즈|프러포즈|생일|결혼|허니문|파티|이벤트/,
  shut: /못들어가|못들어|안열|통제|폐쇄|출입|파도/,
  // 아래는 대개 답이 없는 주제
  pickup: /픽업|데리러|송영|셔틀|호텔|숙소|태워/,
  insurance: /보험/,
  seaNow: /오늘바다|지금바다|내일바다|바다상태|시야|수온|물온도|추운|춥|추워/,
  bbq: /바베큐|바비큐|bbq|선셋/,
  meal: /점심|식사|밥|도시락|간식/,
  seasick: /멀미/,
  sleep: /어디서자|에서자(요|나|는)|잠(은|을|자)|숙박/,
  where: /어디서(?!자|갈아|씻|먹|사|예약|볼|봐|확인)|어디로가(면|야)|어디에서(?!자|갈아|씻|먹|사|예약|볼|봐|확인)|집합장소|모이는|모이나|모여|만나는곳|만나요|위치|주소|찾아가|오는길|가는길/,
  language: /한국어|한국말|한국인|일본어|영어/,
  pay: /카드|현금|결제|페이|환전|송금|지불|어떻게내|원화로|엔화로/,
  change: /변경|바꾸|바꿀|바꿔|옮기|옮길|미루|미룰|연기/,
  water: /(?<![선동산건])물(을|도|은)?(주|줘|드리|제공)|생수|마실물|음료/,
  life: /거북이|고래|상어|니모|만타(?!나|요|고|는|면|도|기|려|실)|산호/,
  makeup: /화장(?!실)|메이크업/,
  noCar: /택시|버스|대중교통|모노레일|걸어서|차없이|카없이/,
  pet: /강아지|반려|고양이/,
  net: /와이파이|wifi/,
  drink: /(?<!미)술(?!관)|음주|맥주(?!병)|숙취/,
  smoke: /담배|흡연/,
  depth: /몇미터|깊(이|게|나|은|어|숙)|수심|몇m/,
  /** 강사 한 사람이 돌보는 수 — 투어마다 다르다 */
  perGuide: /(강사|가이드|선생님).{0,4}(한명|한분|1명|1인|당|몇명)|몇명(을|이나|씩)?(맡|담당|데리|돌보)|(일대일|1대1|1:1)/,
  practice: /연습|훈련|바로(잠수|입수|들어가|내려가)|배우고들어|호흡법?(을|도)?(배|알려|가르)/,
  guardian: /보호자|(부모님?|엄마|아빠)(이|가|도|과|와|랑|이랑)?(없이|꼭|동반|동행|(같이|함께)(들어|해야|타야))|(아이|애|학생|어린이)들?(만|혼자|끼리)/,
  onBoat: /배에만|배만|구경만|보기만|안들어가(고|는사람|는가족)|안하는(사람|가족|일행|친구)|(배|보트)에서(기다|구경|대기)|따라만/,
  capacity: /정원|(?<!강사.{0,9}|가이드.{0,9}|선생님.{0,9})몇(명|인|분)(까지|이나)?(?!부터|을?(맡|담당|데리|돌보)|이에|이예)|\d+명(이서|이|도|까지)?(탈|타)|최대인원|인원제한/,
  species: /어종|(어떤|무슨)(물고기|고기|생선)(?!.{0,4}(볼|보|만나))|(뭐|뭘|무엇을)(를)?(잡|낚)|(5종|다섯종)(이|은|은요|류)/
};

const TOURS: [RegExp, string[]][] = [
  [/스노클|스노쿨|스노켈/, ['blue-cave-snorkeling']],
  [/케라마/, ['kerama-dive']],
  [/펀다이/, ['fun-dive']],
  [/체험다이|체험스쿠버/, ['blue-cave-dive', 'kerama-dive']],
  [/푸른동굴|블루케이브/, ['blue-cave-snorkeling', 'blue-cave-dive']],
  [/트롤링|참치|청새치/, ['biggame-trolling-8h']],
  [/체험낚시/, ['trial-fishing-4h']],
  [/5종|다섯종/, ['fishing-5species-6h']],
  [/낚시|낚싯/, ['trial-fishing-4h', 'fishing-5species-6h', 'overnight-fishing', 'biggame-trolling-8h']],
  [/요트|크루징|크루즈/, ['luxury-yacht-cruise', 'middle-yacht-cruise']],
  [/어드밴스|aow/, ['aow-course', 'owaow-course']],
  [/오픈워터/, ['ow-course', 'owaow-course']],
  [/자격증|라이센스|라이선스|padi|교육/, ['ow-course', 'aow-course', 'owaow-course', 'specialty-course']],
  [/다이빙|스쿠버/, ['blue-cave-dive', 'kerama-dive', 'fun-dive', 'ow-course', 'aow-course', 'owaow-course']]
];

/** 손님이 말한 투어 — "푸른동굴 스노클링"처럼 겹치면 둘 다 맞는 것만 */
function toursIn(text: string): string[] {
  // "자격증이 없는데"는 자격증 과정을 묻는 것이 아니다
  const rest = text.replace(TOPICS.noLicense, '');
  const hits = TOURS.filter(([re]) => re.test(rest)).map(([, slugs]) => slugs);
  if (!hits.length) return [];
  const both = hits.reduce((a, b) => (a.some((s) => b.includes(s)) ? a.filter((s) => b.includes(s)) : a));
  return TOUR_CATALOG.map((t) => t.slug).filter((s) => both.includes(s));
}

const topicsIn = (text: string) => Object.keys(TOPICS).filter((k) => TOPICS[k].test(text));

/** 여러 답에 두루 나오는 주제 — 함께 물은 다른 주제가 있으면 그쪽을 따른다 */
const BROAD = new Set(['refund', 'deposit', 'gear', 'bring', 'license']);

/** 답 속에 스치듯 나와도 그 물음의 답은 아닌 주제 — "바다 상태에 따라…"는 오늘 바다의 답이 아니다 */
const ASK_ONLY = new Set(['seaNow', 'life', 'course', 'where', 'pay']);

/** 무엇을 묻는지는 말해 주지 않는 말(앞 두 글자) */
const EMPTY =
  /^(있나|있어|있을|있는|있죠|없나|없어|되나|될까|되는|돼요|된다|하나|하는|할까|할수|해도|해야|하고|하면|하려|했는|어떻|어떡|어떤|어때|언제|얼마|무엇|뭐가|뭐를|어디|어느|가능|괜찮|필요|투어|오키|저희|우리|제가|정말|혹시|그리|그냥|그날|때문|인가|주세|주시|알려|추천|업체|나요|수도|경우|손님|궁금|문의|질문|싶어|싶은|따로|같이|함께|미리|보통|예약|참여|진행|당일|다음|바다|오키나|한번|이거|그거|에서|까지|부터|전에|후에|먹을|쓰는|데려)/;
const wordsIn = (text: string) =>
  [...new Set((text.toLowerCase().match(/[가-힣]{2,}|[a-z0-9]{3,}/g) ?? []).map((w) => w.slice(0, 2)))].filter((w) => !EMPTY.test(w));

/** 바로 답해도 되는 점수, 되물어 볼 만한 점수, 둘째와 이만큼은 벌어져야 바로 답한다 */
const SURE = 0.72;
const MAYBE = 0.45;
const APART = 0.12;

const PRICE = /얼마(?!나)|가격|요금|비용|금액|몇엔|비싸|비싼/;
const DATE = /예약(가능|되|돼|할|하|방법|날짜|은어|어떻|신청|변경)|자리(있|남)|빈자리|(내일|모레|이번주|다음주|주말|\d+월\d*일?)/;

const HUMAN = /연락처|전화|카톡|카카오|상담|사람이랑|사람과|직원|강사님?(이랑|과|한테|께|에게)/;

/** 이미 한 예약을 고쳐 달라는 부탁 — 규정이 아니라 사람이 답할 일 */
const MY_BOOKING = /예약.{0,6}(취소|변경|확인|수정)(좀)?(해주세요|해줘|해주실|해주시|부탁)/;

export function matchAsk(question: string, items: AskItem[], here?: string): AskMatch {
  const q = flat(question);
  if (!q) return { kind: 'none' };
  const same = items.find((i) => flat(i.ask) === q);
  if (same) return { kind: 'answer', item: same };
  if (/^(안녕|하이|헬로|hello|hi$|반가)/.test(q) && q.length < 9) return { kind: 'hello' };
  if (/(감사|고마|고맙|땡큐|thank)/.test(q) && q.length < 12) return { kind: 'thanks' };

  if (MY_BOOKING.test(q)) return { kind: 'human' };

  const said = toursIn(q);
  const every = topicsIn(q);
  // 몸 상태는 안전이 먼저 — 다른 것을 함께 물어도 그 답부터
  const topics = every.includes('health') ? ['health'] : every;
  const known = new RegExp([...topics.map((k) => TOPICS[k].source), ...TOURS.map(([re]) => re.source)].join('|') || '$^', 'g');
  // 주제로도 투어로도 풀리지 않은 낱말 — 어드민이 새로 적은 물음은 이것으로 찾는다
  const words = wordsIn(question.replace(/[^0-9a-zA-Z가-힣\s]/g, ' ').replace(known, ' '));

  const tours = said.length ? said : here ? [here] : [];
  if (PRICE.test(q) && !topics.some((k) => k !== 'license')) return { kind: 'price', tours };

  const ranked = items
    .map((item) => ({ item, score: scoreOf(item) }))
    .filter((r) => r.score >= MAYBE)
    .sort((a, b) => b.score - a.score);
  const [first, second] = ranked;
  if (first && first.score >= SURE && (!second || first.score - second.score >= APART) && !aboutOther(first.item)) {
    return { kind: 'answer', item: first.item };
  }
  if (topics.length && topics.every((k) => k === 'howLong' || k === 'clock')) return { kind: 'time', tours };
  if (first) return { kind: 'near', sure: first.score >= SURE, items: ranked.filter((r) => first.score - r.score < 0.25).slice(0, 3).map((r) => r.item) };
  if (DATE.test(q) && !topics.length) return { kind: 'date' };
  if (HUMAN.test(q)) return { kind: 'human' };
  return { kind: 'none' };

  /** 특정 투어의 이야기인데 손님은 그 투어를 말하지도 보고 있지도 않다 — "몇 시까지 가요?"에 케라마 시간을 답하지 않는다 */
  function aboutOther(item: AskItem): boolean {
    const named = toursIn(flat(item.ask));
    if (!named.length || named.length > 4) return false;
    // "체험다이빙은 몇 시 출발이에요?" — 시간·인원·어종은 투어마다 다르니, 말한 투어 가운데 하나의 것만 답하지 않는다
    if (['clock', 'capacity', 'species'].some((k) => topics.includes(k)) && said.some((t) => !named.includes(t))) return true;
    return !named.some((t) => said.includes(t) || t === here);
  }

  function scoreOf(item: AskItem): number {
    const ask = flat(item.ask);
    const answer = flat(item.answer);
    let sum = 0;
    let max = 0;
    for (const k of topics) {
      const weight = BROAD.has(k) ? 0.7 : 1;
      max += weight;
      sum += weight * (TOPICS[k].test(ask) ? 1 : !ASK_ONLY.has(k) && TOPICS[k].test(answer) ? (BROAD.has(k) ? 0.7 : 0.5) : -0.5);
    }
    // 주제를 알아들었으면 나머지 낱말은 비길 때만 거든다
    if (topics.length) sum += 0.04 * words.filter((w) => ask.includes(w)).length;
    else {
      for (const w of words) {
        max += 1;
        sum += ask.includes(w) ? 1 : answer.includes(w) ? 0.3 : -0.5;
      }
    }
    if (!max) return 0;
    let score = Math.min(1, sum / max);
    // 손님이 말하지 않은 것까지 묻는 물음은 조금 뒤로 — "환불 규정"에 "태풍이 오면 취소"보다 "취소하면 얼마나"
    if (topics.length) score -= 0.13 * topicsIn(ask).filter((k) => !topics.includes(k) && !BROAD.has(k)).length;
    if (said.length) score *= item.tours.some((t) => said.includes(t)) ? 1 : 0.4;
    else if (here) score *= item.tours.includes(here) ? 1 : 0.7;
    // 물음에 투어 이름이 박혀 있는데 손님은 말하지 않았다 — 다른 투어 이야기일 수 있다
    if (!said.length && !here && toursIn(ask).length) score *= 0.9;
    return score;
  }
}

/** 올려 둔 답으로는 모자란 물음 — 이때만 AI에게 읽힌다. 요금·날짜·상담은 AI가 답하지 않는다. */
export const needsAi = (m: AskMatch): boolean =>
  m.kind === 'none' || (m.kind === 'time' && m.tours.length > 0) || (m.kind === 'near' && !m.sure);

/** 눌러서 물어볼 것들 — 보고 있는 투어의 것부터, 이미 본 것은 뺀다. */
export function suggestAsks(items: AskItem[], seen: string[], here: string | undefined, n: number): AskItem[] {
  const left = items.filter((i) => !seen.includes(i.ask));
  const mine = here ? left.filter((i) => i.tours.includes(here)) : [];
  return [...mine, ...left.filter((i) => !mine.includes(i))].slice(0, n);
}
