import { isSupabaseEnabled } from '@/lib/supabase/server';
import { jstDateKey } from '@/lib/visit-key';
import { listGeoChecks } from '@/lib/geo-store';
import { GEO_PLATFORMS, GEO_QUESTIONS, monthMatrix, summarizeByMonth, type GeoTally } from '@/lib/geo-checks';
import AdminShell from '@/components/admin/AdminShell';
import GeoCheckForm from '@/components/admin/GeoCheckForm';
import GeoManual from '@/components/admin/GeoManual';
import GeoSetup from '@/components/admin/GeoSetup';

export const dynamic = 'force-dynamic';

const tallyText = (t?: GeoTally) => (t?.checks ? `${t.mentioned} · ${t.cited} · ${t.recommended} / ${t.checks}` : '');

/** 이달 물어보기 — 한 달에 한 번, 같은 질문 10개를 AI 4곳에 묻고 나왔는지 표시한다. */
export default async function AdminGeoCheckPage() {
  const enabled = isSupabaseEnabled();
  const geo = await listGeoChecks();
  const months = summarizeByMonth(geo.checks);
  const latest = months[0];
  const matrix = latest ? monthMatrix(geo.checks, latest.month) : {};
  const questions = [...GEO_QUESTIONS, ...Object.keys(matrix).filter((q) => !(GEO_QUESTIONS as readonly string[]).includes(q))];

  return (
    <AdminShell title="이달 물어보기">
      {enabled && !geo.ready && <GeoSetup />}
      <p className="max-w-[44em] text-[18px] leading-relaxed">
        질문을 복사해 AI에게 그대로 묻고, 답에 오키니티가 나왔는지만 표시해 주세요. <b>언급</b>은 이름이 나온 것, <b>출처</b>는 okinity.com이 링크로 나온 것,{' '}
        <b>추천</b>은 추천 목록에 들어간 것이에요. 답을 붙여 넣으면 추천만 빼고 채워 드려요.
      </p>
      <GeoManual open={geo.checks.length === 0} />
      <div className="mt-8">
        <GeoCheckForm checks={geo.checks} today={jstDateKey()} disabled={!enabled || !geo.ready} />
      </div>

      {latest && (
        <>
          <section id="months" className="after scroll-mt-24">
            <h2 className="q">
              달마다 <small>언급 · 출처 · 추천 / 이름 없이 물은 수</small>
            </h2>
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>월</th>
                    {GEO_PLATFORMS.map((p) => (
                      <th key={p}>{p}</th>
                    ))}
                    <th>모두</th>
                    <th>이름을 넣어 물으면</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m.month}>
                      <th>{m.month}</th>
                      {GEO_PLATFORMS.map((p) => (
                        <td key={p}>{tallyText(m.byPlatform[p]) || '안 물어봄'}</td>
                      ))}
                      <td>
                        <b>{tallyText(m.total)}</b>
                      </td>
                      <td>{m.named.checks ? tallyText(m.named) : '안 물어봄'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="after">
            <h2 className="q">{latest.month} 질문별 결과</h2>
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>질문</th>
                    {GEO_PLATFORMS.map((p) => (
                      <th key={p}>{p}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {questions.map((q) => (
                    <tr key={q}>
                      <th>{q}</th>
                      {GEO_PLATFORMS.map((p) => {
                        const c = matrix[q]?.[p];
                        const tags = c ? [c.mentioned && '언급', c.cited && '출처', c.recommended && '추천'].filter(Boolean) : [];
                        return (
                          <td key={p}>
                            {!c ? '안 물어봄' : tags.length ? <b className="good">{tags.join('·')}</b> : '없음'}
                            {c?.summary && <small className="block">{c.summary}</small>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </AdminShell>
  );
}
