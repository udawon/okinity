import { getTourCatalogEntry } from './tour';

/**
 * 검색 결과·브라우저 탭에 보이는 투어 제목의 문구 키(tourDetail 네임스페이스) — 화면의 투어 이름은 바꾸지 않는다.
 * 2027-01-02 서치콘솔: 제목에 "오키나와"가 없어 "오키나와 스쿠버다이빙" 33~35위. 지역을 앞에 둔다.
 */
export function tourTitleKey(slug: string): 'metaTitle' | 'metaTitleYacht' {
  return getTourCatalogEntry(slug)?.categoryId === 'yacht' ? 'metaTitleYacht' : 'metaTitle';
}

/** 준비 중(비공개)인 투어는 검색에서 뺀다. 저장소를 못 읽었으면(storeRead=false) 공개 여부를 모르니 빼지 않는다. */
export function hideFromSearch({ published, storeRead }: { published: boolean; storeRead: boolean }): boolean {
  return storeRead && !published;
}
