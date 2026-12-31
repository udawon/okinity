/** 다른 곳(투어 예약 카드)의 단추에서도 고래상어를 부를 수 있게 — 창은 화면에 하나뿐이다. */
export const ASK_EVENT = 'okinity:ask';
export const openAsk = () => window.dispatchEvent(new Event(ASK_EVENT));
