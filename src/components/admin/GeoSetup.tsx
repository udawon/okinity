/** 측정용 표가 아직 없을 때 — 처음 한 번만 필요한 설정 안내 */
export default function GeoSetup() {
  return (
    <div className="mb-8 border-l-4 border-amber-500 pl-4 leading-relaxed">
      <b>처음 한 번 설정이 필요해요</b>
      <ol className="mt-1 list-decimal pl-5">
        <li>Supabase 대시보드 → 왼쪽 메뉴 SQL Editor</li>
        <li>
          저장소의 <code>docs/supabase-geo-tracking.sql</code> 내용을 붙여넣고 RUN
        </li>
        <li>이 화면을 새로고침하면 이 안내가 사라져요.</li>
      </ol>
    </div>
  );
}
