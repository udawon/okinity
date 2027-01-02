/**
 * 2027-01-02 이전에 올린 사진 가운데 손님 얼굴이 보이지 않는 것 — 한 장씩 크게 보고 골랐다.
 * 이 사진들은 허락 표시가 없어도 카드에 쓴다. 이후의 사진은 강사가 기록할 때 누르는 표시를 따른다.
 * fx·fy 는 주인공이 있는 자리(0~1), star 는 찍힌 것이 확인된 주인공, wide:false 는 여행 정보 카드에 어울리지 않는 사진, air 는 물 밖 사진.
 */
export type PhotoSeed = { fx: number; fy: number; star?: string; wide?: false; air?: true };
const SEEDS: Record<string, PhotoSeed> = {
  '1795459438044-oaq312.webp': { fx: 0.43, fy: 0.65, wide: false }, // 바위 밑 상어
  '1794520167317-o3xf2g.webp': { fx: 0.5, fy: 0.55 }, // 아래에서 본 오리발 고리
  '1794521104713-k5njpx.webp': { fx: 0.5, fy: 0.6 }, // 푸른동굴 실루엣 두 사람
  '1794196983095-772si8.webp': { fx: 0.42, fy: 0.5, wide: false }, // 동굴 입구 실루엣
  '1790267878297-eascgt.webp': { fx: 0.47, fy: 0.5, wide: false }, // 바다로 걸어가는 뒷모습
  '1789591374463-nlan86.webp': { fx: 0.5, fy: 0.6, wide: false }, // 푸른동굴 실루엣 두 사람
  '1789589798064-qj7bzf.webp': { fx: 0.5, fy: 0.6, wide: false }, // 푸른동굴 실루엣 두 사람
  '1788123021530-heny2i.webp': { fx: 0.6, fy: 0.5, air: true }, // 하늘과 수평선
  '1788122983039-nlf6hb.webp': { fx: 0.53, fy: 0.6 }, // 멀리 내려가는 뒷모습
  '1786440074305-af3jk1.webp': { fx: 0.54, fy: 0.5 }, // 해를 등진 실루엣
  '1786440067002-l902i2.webp': { fx: 0.6, fy: 0.5 }, // 물고기 떼
  '1786099561125-aoly78.webp': { fx: 0.5, fy: 0.6 }, // 산호
  '1786099548505-ktkdn2.webp': { fx: 0.45, fy: 0.5, air: true }, // 뭉게구름과 바다
  '1786099540503-ep6bz3.webp': { fx: 0.5, fy: 0.5 }, // 산호 위
  '1785866981759-2orc9d.webp': { fx: 0.55, fy: 0.5 }, // 산호와 줄무늬 물고기
  '1785866966507-6sp5k0.webp': { fx: 0.4, fy: 0.5, wide: false }, // 동굴 안 푸른빛
  '1785866006606-7d69i3.webp': { fx: 0.5, fy: 0.4 }, // 손끝의 물고기
  '1785865982690-qmannc.webp': { fx: 0.48, fy: 0.6, wide: false }, // 보드를 잡은 세 사람(정수리)
  '1786380601410-8ee3gu.webp': { fx: 0.5, fy: 0.5, wide: false }, // 잡은 물고기
  '1785198344563-vnbgv5.webp': { fx: 0.55, fy: 0.55, star: '거북이' }, // 거북이
  '1785198207719-tpbwf7.webp': { fx: 0.45, fy: 0.5 }, // 산호
  '1785198236823-njrczd.webp': { fx: 0.75, fy: 0.4 }, // 산호 언덕
  '1784834436149-mjc9tt.webp': { fx: 0.5, fy: 0.5, wide: false }, // 바위틈
  '1784834415927-pjyunm.webp': { fx: 0.33, fy: 0.5, star: '거북이' }, // 거북이
  '1783371098576-l6pqih.webp': { fx: 0.5, fy: 0.5, star: '거북이', wide: false }, // 거북이와 사람
  '1783371085747-4rg6ju.webp': { fx: 0.5, fy: 0.5 }, // 산호 위의 오리발
  '1783371043588-kcbh6u.webp': { fx: 0.42, fy: 0.5, star: '거북이' }, // 거북이
};
const nameOf = (url: string) => url.split(/[?#]/)[0].split('/').at(-1) ?? '';
export const seedOf = (url: string): PhotoSeed | undefined => SEEDS[nameOf(url)];
export const isPlain = (url: string): boolean => nameOf(url) in SEEDS;
