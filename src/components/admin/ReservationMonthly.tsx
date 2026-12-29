'use client';

import { useMemo, useState } from 'react';
import SettlementRow from './SettlementRow';
import {
  effectiveDate,
  monthKey,
  emptySettlement,
  type SettlementMap
} from '@/lib/inquiry-settlement';
import type { Inquiry } from '@/lib/inquiries/types';

const won = (n: number) => '₩' + n.toLocaleString('ko-KR');
const yen = (n: number) => '¥' + n.toLocaleString('ko-KR');

/**
 * 예약 월별 보기 — 확정일(없으면 희망일) 기준으로 월 단위 탐색. 그 달 예약 목록 + 정산 수익 합계(¥/₩).
 * 각 행에서 확정일·정산금액을 바로 입력(환율 자동 변환). 날짜 없는 예약은 하단 '날짜 미정'에 모아 노출.
 */
export default function ReservationMonthly({
  inquiries,
  settlements,
  rate,
  todayKey
}: {
  inquiries: Inquiry[];
  settlements: SettlementMap;
  rate: number;
  todayKey: string;
}) {
  const [ty, tm] = todayKey.split('-').map(Number);
  const [ym, setYm] = useState({ y: ty, m: tm }); // m: 1-based

  // 예약 → { inquiry, settlement, mk(월키) }
  const rows = useMemo(
    () =>
      inquiries.map((q) => {
        const s = settlements[q.id] ?? emptySettlement();
        const eff = effectiveDate(s.confirmedDate, q.date);
        return { q, s, eff, mk: monthKey(eff) };
      }),
    [inquiries, settlements]
  );

  const curKey = `${ym.y}-${String(ym.m).padStart(2, '0')}`;
  const monthRows = useMemo(
    () =>
      rows
        .filter((r) => r.mk === curKey)
        .sort((a, b) => a.eff.localeCompare(b.eff) || a.q.name.localeCompare(b.q.name)),
    [rows, curKey]
  );
  const undated = useMemo(() => rows.filter((r) => r.mk === ''), [rows]);

  // 수익 합계 — 취소 제외, 그 달 정산금액 합.
  const totals = useMemo(() => {
    let jpy = 0;
    let krw = 0;
    let counted = 0;
    for (const r of monthRows) {
      if (r.q.status === 'canceled') continue;
      if (r.s.amountJPY) jpy += r.s.amountJPY;
      if (r.s.amountKRW) krw += r.s.amountKRW;
      if (r.s.amountJPY || r.s.amountKRW) counted += 1;
    }
    return { jpy, krw, counted };
  }, [monthRows]);

  const shift = (delta: number) =>
    setYm(({ y, m }) => {
      const idx = (y * 12 + (m - 1)) + delta;
      return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
    });

  return (
    <div className="space-y-4">
      {/* 달 고르기 + 그 달 한 줄 요약 */}
      <div className="month">
        <button type="button" onClick={() => shift(-1)} aria-label="이전 달">
          ‹
        </button>
        <h2>
          {ym.y}년 {ym.m}월
        </h2>
        <button type="button" onClick={() => shift(1)} aria-label="다음 달">
          ›
        </button>
        {curKey !== todayKey.slice(0, 7) && (
          <button type="button" className="now-month" onClick={() => setYm({ y: ty, m: tm })}>
            이번 달로
          </button>
        )}
        <p title="확정한 날이 있으면 확정일, 없으면 손님이 바란 날로 셉니다">
          예약 <b>{monthRows.length}건</b>
          {totals.counted > 0 && (
            <>
              {' '}
              · 정산 <b>{yen(totals.jpy)}</b> <span>({won(totals.krw)})</span> · 금액을 적은 {totals.counted}건
            </>
          )}
        </p>
      </div>

      {/* 그 달 예약 목록 */}
      <div className="settle">
        {monthRows.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">이 달에는 예약이 없어요.</p>
        ) : (
          monthRows.map((r) => (
            <SettlementRow key={r.q.id} inquiry={r.q} settlement={r.s} rate={rate} />
          ))
        )}
      </div>

      {/* 날짜 미정 — 확정일을 지정하면 해당 월로 들어간다 */}
      {undated.length > 0 && (
        <div className="settle">
          <p className="cap mt-10 pb-2">날짜를 아직 안 정한 예약 {undated.length}건. 확정일을 적으면 그 달로 옮겨져요.</p>
          {undated.map((r) => (
            <SettlementRow key={r.q.id} inquiry={r.q} settlement={r.s} rate={rate} />
          ))}
        </div>
      )}
    </div>
  );
}
