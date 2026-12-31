import { describe, expect, it } from 'vitest';
import { readAnswer, withRead } from './geo-answer';

const known = ['플레어다이브 (FLARE DIVE)', '홍스타다이브', '오키나와 블루다이브'];
const read = (text: string, html = '', question = '오키나와에 한국인이 운영하는 다이빙샵 있어?') => readAnswer({ text, html, question, known });

describe('AI 답 붙여 넣기 — 언급·출처·업체·사이트를 찾아 채운다', () => {
  it('ChatGPT 답(마크다운) — 이름, 우리 주소, 아는 업체, 다른 사이트', () => {
    const r = read(
      '한국인이 운영하는 곳을 찾았어요.\n\n1. **플레어다이브** – 온나손 ([flaredive.co.kr](https://flaredive.co.kr/?utm_source=chatgpt.com))\n2. **OKINITY(오키니티)** – 나하 ([okinity.com](https://okinity.com/ko?utm_source=chatgpt.com))\n3. **바다샵** – 차탄. [클룩](https://www.klook.com/ko/activity/1/?utm_source=chatgpt.com)'
    );
    expect(r).toMatchObject({ mentioned: true, cited: true, citedUrl: 'https://okinity.com/ko', shops: ['플레어다이브'], sites: ['flaredive.co.kr', 'klook.com'] });
    expect(r.maybe).toEqual(['바다샵']);
    expect(r.doubt).toBe(false);
  });
  it('화면에서 긁은 답(HTML) — 글자에는 없는 링크까지 읽는다', () => {
    const r = read(
      '홍스타 다이브 와 오키나와블루다이브 가 있습니다.',
      '<meta charset="utf-8"><p><strong>홍스타 다이브</strong> 와 <b>오키나와블루다이브</b><a href="https://m.blog.naver.com/abc/1">블로그</a><a href="https://www.google.com/url?q=https%3A%2F%2Fwww.waug.com%2Fko%2F1&amp;sa=U">WAUG</a><a href="https://google.com/goto?url=CAES">x</a></p>'
    );
    expect(r.shops).toEqual(['홍스타다이브', '오키나와 블루다이브']);
    expect(r.sites).toEqual(['blog.naver.com', 'waug.com']);
    expect(r.maybe).toEqual([]);
    expect(r.mentioned || r.cited).toBe(false);
  });
  it('함께 복사된 질문 속 이름은 언급이 아니다', () => {
    const q = '오키니티(OKINITY) 어때? 후기 알려줘';
    expect(read(`${q}\n\n해당 업체 후기를 정리하면 평이 좋습니다.`, '', q).mentioned).toBe(false);
    expect(read(`${q}\n\n오키니티는 오키나와의 한국인 다이빙샵입니다.`, '', q).mentioned).toBe(true);
  });
  it('이름이 나와도 "못 찾았다"는 말이면 표시하지 않고 읽어 보라고 한다', () => {
    const r = read('오키니티에 대한 정보를 찾을 수 없습니다.');
    expect(r).toMatchObject({ mentioned: false, doubt: true });
  });
  it('다른 채널 이름도 언급으로 본다', () => {
    expect(read('포뇨강사가 진행하는 투어').mentioned).toBe(true);
  });
  it('굵은 글씨라도 업체 이름이 아닌 것은 후보에 넣지 않는다', () => {
    const r = read('**가격:** 9,000엔\n**추천 이유**\n### 한눈에 비교\n**오전 8시가 좋습니다.**\n**10,000엔~**\n- **마린하우스 시사**: 나하');
    expect(r.maybe).toEqual(['마린하우스 시사']);
  });
  it('AI·검색 자기 주소는 사이트로 세지 않는다', () => {
    expect(read('https://chatgpt.com/c/1 https://www.google.com/search?q=1 https://search.naver.com/x https://claude.ai/').sites).toEqual([]);
  });
  it('빈 글은 아무것도 채우지 않는다', () => {
    expect(read('  ')).toEqual({ mentioned: false, doubt: false, cited: false, citedUrl: '', shops: [], sites: [], maybe: [] });
  });
});

describe('withRead — 붙여 넣은 것을 적던 칸에 보탠다', () => {
  const row = { mentioned: false, cited: false, recommended: true, citedUrl: '', shops: '손으로 적은 곳', sites: '', summary: '메모' };
  it('답을 붙이고 출처 목록을 또 붙여도 쌓인다', () => {
    const once = withRead(row, read('플레어다이브와 오키니티가 있어요'));
    const twice = withRead(once, read('https://okinity.com/ko https://www.waug.com/1 플레어다이브'));
    expect(twice).toEqual({ mentioned: true, cited: true, recommended: true, citedUrl: 'https://okinity.com/ko', shops: '손으로 적은 곳, 플레어다이브', sites: 'waug.com', summary: '메모' });
  });
});
