import type { Done, Numbers, Task } from '@/lib/exposure';
import { getTourCatalogEntry } from '@/lib/tour';
import { taggedUrl } from '@/lib/traffic-source';
import { site } from '@/config/site.config';

/** 화면 주소를 사람이 부르는 이름으로 */
export function pageName(path: string): string {
  const tour = /^\/(?:ko|en|ja)\/tours\/([a-z0-9-]+)/.exec(path);
  const lang = path.startsWith('/en') ? ' (영어)' : path.startsWith('/ja') ? ' (일본어)' : '';
  if (tour) return (getTourCatalogEntry(tour[1])?.name ?? tour[1]) + lang;
  const rest = path.replace(/^\/(ko|en|ja)/, '');
  const names: Record<string, string> = { '': '홈', '/faq': '자주 묻는 질문', '/about': '소개', '/reserve': '예약', '/gallery': '갤러리', '/blog': '블로그', '/notice': '공지', '/sns': '링크 모음' };
  return (names[rest] ?? (rest.startsWith('/blog/') ? '블로그 글' : rest.startsWith('/events/') ? '행사' : path)) + lang;
}
export const BIO_LINK = taggedUrl(`${site.url}/ko/sns`, 'instagram');

const times = (n: number) => n.toLocaleString('ko-KR');
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const month = (d: string) => `${Number(d.slice(5, 7))}월`;

export type Do = {
  why: string;
  title: string;
  facts: string[];
  say?: string;
  /** 노란 단추 — 어디로 가는지 */
  go: { label: string; href: string; out?: boolean };
  /** 복사해야 하는 글이 있으면 */
  copy?: string;
  /** 다 한 뒤 누르는 것. 없으면 그 화면에서 저절로 적힌다 */
  done?: Omit<Done, 'on'>;
  line: string;
  hint: string;
};

/** 할 일 하나를 사람 말로 */
export function wordsOf(t: Task, today: string, numbers: (path: string) => Numbers | null): Do {
  switch (t.kind) {
    case 'bot':
      return {
        why: t.all ? 'AI 로봇 여럿이 한꺼번에 끊겼어요' : '자주 오던 로봇이 뜸해요',
        title: `${t.ai}에 ${t.gap}일째 안 읽히고 있어요`,
        facts: [t.all ? '사이트가 로봇을 막고 있을 수 있어요' : '새로 쓴 글이 있으면 다시 오기 쉬워요'],
        say: t.all ? '아래 화면을 찍어 사이트를 만든 분께 보내 주세요.' : undefined,
        go: { label: '로봇이 다녀간 날 보기', href: '/admin/geo/traffic#reads' },
        done: { id: t.id, kind: 'bot', name: t.ai, path: t.ai, query: '', base: null },
        line: `${t.ai} 로봇이 ${t.gap}일째 안 와요`, hint: '확인'
      };
    case 'list':
      return {
        why: `구글에 아직 없는 화면${t.more ? ` · 뒤에 ${t.more}개 더` : ''}`,
        title: `${pageName(t.path)}, 검색해도 안 나와요`,
        facts: ['열리는 화면에서 “색인 생성 요청”을 한 번 누르면 돼요'],
        say: t.state ? `구글이 말하는 까닭: ${t.state}` : undefined,
        go: { label: '구글에 알리러 가기', href: t.link || 'https://search.google.com/search-console', out: true },
        done: { id: t.id, kind: 'list', name: pageName(t.path), path: t.path, query: '', base: numbers(t.path) },
        line: `${pageName(t.path)} 화면을 구글에 알리기`, hint: '1분'
      };
    case 'faq':
      return {
        why: t.live ? `읽고 올리기만 하면 되는 답 ${t.ready}개` : `써 둔 답 ${t.ready}개가 아직 손님에게 안 보여요`,
        title: `“${t.ask}” 답 올리기`,
        facts: ['올리면 구글과 AI가 읽어 가고, 투어 화면과 고래상어도 이 답을 써요'],
        go: { label: '읽고 올리기', href: `/admin/faq/answer?q=${encodeURIComponent(t.question)}` },
        line: `“${t.ask}” 답 올리기`, hint: `${t.ready}개 남음`
      };
    case 'answer':
      return {
        why: `AI가 우리를 못 찾은 질문${t.more ? ` · 뒤에 ${t.more}개 더` : ''}`,
        title: `“${t.ask}”`,
        facts: [`${t.asked.join(', ')}에 물었더니 오키니티가 안 나왔어요`],
        say: t.rivals.length ? `대신 나온 곳: ${t.rivals.slice(0, 4).join(', ')}` : undefined,
        go: { label: '답 쓰기', href: `/admin/geo/answer?q=${encodeURIComponent(t.question)}` },
        line: `“${t.ask}”에 답 쓰기`, hint: 'AI가 못 찾음'
      };
    case 'bio':
      return {
        why: '한 번만 해 두면 돼요',
        title: '인스타그램 소개란에 이 주소를 넣어 주세요',
        facts: [BIO_LINK.replace('https://', '')],
        say: '넣어 두면 카드를 보고 온 손님이 그 카드의 투어로 바로 가고, 어느 카드를 보고 왔는지 예약까지 남아요.',
        copy: BIO_LINK,
        go: { label: '주소 복사하고 인스타그램 열기', href: 'https://www.instagram.com/accounts/edit/', out: true },
        done: { id: 'bio', kind: 'bio', name: '인스타그램 소개란 링크', path: '', query: '', base: null },
        line: '인스타그램 소개란에 링크 넣기', hint: '1분'
      };
    case 'check':
      return {
        why: '한 달에 한 번',
        title: `${month(today)}에도 AI에게 물어볼 때예요`,
        facts: ['질문 열 개를 그대로 복사해 묻고, 나왔는지만 표시하면 돼요'],
        say: t.last ? `지난번은 ${md(t.last)}. 그때와 나란히 견줘 드려요.` : undefined,
        go: { label: '물어보러 가기', href: '/admin/geo/check' },
        line: `${month(today)} AI 물어보기`, hint: '40분'
      };
    case 'rank': {
      const slug = /\/tours\/([a-z0-9-]+)/.exec(t.page)?.[1];
      return {
        why: '조금만 오르면 첫 화면이에요',
        title: `“${t.query}”로 찾는 손님에게 답하기`,
        facts: [`지금 ${t.now.position.toFixed(0)}번째쯤`, `28일 동안 ${times(t.now.impressions)}번 보임`, `${times(t.now.clicks)}번 눌림`],
        say: `${pageName(t.page || '/ko')} 화면에 이 말로 물을 법한 질문과 답을 하나 더해 주세요.`,
        go: { label: '답 하나 더하기', href: `/admin/faq/answer${slug ? `?t=${slug}` : ''}` },
        done: { id: t.id, kind: 'rank', name: `“${t.query}”`, path: t.page, query: t.query, base: t.now },
        line: `“${t.query}”로 찾는 손님에게 답하기`, hint: `${t.now.position.toFixed(0)}번째쯤`
      };
    }
    case 'click': {
      const slug = /\/tours\/([a-z0-9-]+)/.exec(t.path)?.[1];
      return {
        why: '보이는데 안 눌려요',
        title: `${pageName(t.path)}, 검색 결과의 소개를 바꿔 보세요`,
        facts: [`28일 동안 ${times(t.now.impressions)}번 보임`, `${times(t.now.clicks)}번 눌림`],
        say: '맨 위 한 줄 요약이 검색 결과에 그대로 나와요. 무엇을 보고 무엇이 좋은지 손님 말로 적어 주세요.',
        go: { label: '소개 고치기', href: slug ? `/admin/tours/${slug}` : '/admin/content' },
        done: { id: t.id, kind: 'click', name: pageName(t.path), path: t.path, query: '', base: t.now },
        line: `${pageName(t.path)}의 검색 소개 바꾸기`, hint: '안 눌림'
      };
    }
  }
}
export const doneName = (d: Done): string => d.name || pageName(d.path);
