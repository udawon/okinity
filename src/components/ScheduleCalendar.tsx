'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ScheduleItem } from '@/lib/content';
import { dayRuns, firstBookableMonth, scheduleItemDates } from '@/lib/schedule-range';
import { okinawaTodayKey } from '@/lib/okinawa-date';

type Status = ScheduleItem['status'];

// 2024-01-07은 일요일 → 요일 헤더(로케일별)를 일요일 시작으로 생성
const weekdayLabels = (locale: string) =>
  Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 7 + i))
  );

/** 날짜 뒤에 붙이는 말 — 영어는 붙이지 않는다 */
const DAY_UNIT: Record<string, string> = { ko: '일', ja: '日' };

const ymKey = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;

export default function ScheduleCalendar({
  items,
  locale,
  statusLabel,
  selectable = false,
  selectedKey = null,
  onSelectDate
}: {
  items: ScheduleItem[];
  locale: string;
  statusLabel: Record<Status, string>;
  /** true면 예약가능 날짜를 클릭할 수 있다(예약 통합용). 미지정 시 읽기전용(기존 동작). */
  selectable?: boolean;
  /** 현재 선택된 날짜 키(YYYY-MM-DD). */
  selectedKey?: string | null;
  onSelectDate?: (key: string, events: ScheduleItem[]) => void;
}) {
  const t = useTranslations('reservation');

  // EN/JA 표시 라벨 — 운영자 일정 텍스트(program)는 한국어 단일 입력이라, 한글이 포함된
  // 텍스트는 비한국어 로케일에서 상태별 번역 라벨(statusLabel)로 대체한다. "태풍 휴무" 같은
  // 안전·운영 정보가 외국인에게 전달되지 않던 문제 해결(2026-07-22 QA ISSUE-001).
  // 운영자가 영문 등 비한글로 입력하면 그대로 노출된다.
  const hasHangul = /[가-힣]/;
  const displayLabel = (e: ScheduleItem) =>
    locale !== 'ko' && hasHangul.test(e.program) ? statusLabel[e.status] : e.program;

  // 날짜별 이벤트 맵 — 기간 항목(endDate)은 모든 날짜로 전개.
  const byDate = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    for (const it of items) {
      for (const key of scheduleItemDates(it)) {
        (map.get(key) ?? map.set(key, []).get(key)!).push(it);
      }
    }
    return map;
  }, [items]);

  // 예약 불가(blocked) 날짜 집합 — 연속 구간 표시(구간 시작에만 라벨)용.
  const blockedSet = useMemo(() => {
    const s = new Set<string>();
    for (const [k, evs] of byDate) if (evs.some((e) => e.status === 'blocked')) s.add(k);
    return s;
  }, [byDate]);

  const shiftKey = (key: string, delta: number) => {
    const [yy, mm, dd] = key.split('-').map(Number);
    const dt = new Date(yy, mm - 1, dd);
    dt.setDate(dt.getDate() + delta);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  };
  const prevKey = (key: string) => shiftKey(key, -1);

  // 오늘 = 영업지(오키나와) 기준 — 서버(UTC)와 방문자 브라우저가 같은 날짜를 계산해야
  // 한국·일본 새벽(0~9시)에 달력 전체가 다시 그려지는 하이드레이션 불일치가 생기지 않는다.
  const todayKey = okinawaTodayKey();
  // 초기 월 = 오늘부터 예약할 수 있는 첫 날이 있는 달 — 시간이 흐르면 달력도 자연히 따라간다.
  const [{ y, m }, setYM] = useState(() => {
    const [ty, tm] = firstBookableMonth(todayKey, items).split('-').map(Number);
    return { y: ty, m: tm - 1 };
  });

  const weekdays = useMemo(() => weekdayLabels(locale), [locale]);
  // 연·월을 조각으로 받아 숫자만 크게(언어별 순서는 그대로: 2026년 12월 / December 2026)
  const monthParts = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).formatToParts(new Date(y, m, 1));

  const firstWeekday = new Date(y, m, 1).getDay(); // 0=일
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  // 그리드 셀: 앞쪽 빈칸 + 1..말일
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
  ];

  // 휴대폰 칸은 좁아 이름이 들어가지 않는다 — 달력 아래에 그 달의 남은 일정을 한 줄씩. 같은 일정은 날짜를 모은다.
  const monthList = new Map<string, { status: Status; label: string; days: number[] }>();
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${ymKey(y, m)}-${String(day).padStart(2, '0')}`;
    if (key < todayKey) continue;
    for (const e of byDate.get(key) ?? []) {
      const label = displayLabel(e);
      const id = `${e.status}|${label}`;
      const row = monthList.get(id) ?? monthList.set(id, { status: e.status, label, days: [] }).get(id)!;
      if (row.days.at(-1) !== day) row.days.push(day);
    }
  }

  const dateKey = (day: number) => ymKey(y, m) + '-' + String(day).padStart(2, '0');

  const shift = (delta: number) => {
    const d = new Date(y, m + delta, 1);
    setYM({ y: d.getFullYear(), m: d.getMonth() });
  };

  // 예약 불가(blocked)·과거만 예약 불가. 프로그램이 있어도 하루 2회+ 투어 여지가 있어 선택 가능.
  const pick = (key: string, evs: ScheduleItem[]) => {
    if (selectable && onSelectDate && !evs.some((e) => e.status === 'blocked') && key >= todayKey) {
      onSelectDate(key, evs);
    }
  };

  const navBtn =
    'grid h-12 w-12 shrink-0 place-items-center rounded-[10px] bg-key text-[26px] font-extrabold leading-none transition-colors hover:bg-white hover:text-rub';

  return (
    <div>
      {/* 헤더: 월 이동 */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <button type="button" aria-label={t('prevMonth')} onClick={() => shift(-1)} className={navBtn}>
          <span aria-hidden>‹</span>
        </button>
        <h2 aria-live="polite" className="num !text-[40px]">
          {monthParts.map((p, i) =>
            /\d/.test(p.value) ? (
              <span key={i}>{p.value.replace(/\D+/g, '')}{/\D/.test(p.value) && <small className="!mr-[0.5em]">{p.value.replace(/\d+/g, '')}</small>}</span>
            ) : (
              <small key={i} className="!ml-[0.12em] !mr-[0.5em] !text-[19px]">
                {p.value.trim()}
              </small>
            )
          )}
        </h2>
        <button type="button" aria-label={t('nextMonth')} onClick={() => shift(1)} className={navBtn}>
          <span aria-hidden>›</span>
        </button>
      </div>

      {/* 요일 헤더 */}
      <div className="cal-week mb-1 text-center text-[14px] text-fog">
        {weekdays.map((w, i) => (
          <div key={i} className="py-1.5">
            {w}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      <div className="cal-days">
        {cells.map((day, i) => {
          if (day === null) return <span key={i} aria-hidden />;
          const key = dateKey(day);
          const evs = byDate.get(key) ?? [];
          const isToday = key === todayKey;
          const isSelected = selectedKey === key;
          // 예약 불가(blocked) 또는 과거만 차단. 프로그램이 있어도 다른 투어 예약 여지가 있으므로 선택 가능.
          const blockedEvs = evs.filter((e) => e.status === 'blocked');
          const hasBlocked = blockedEvs.length > 0;
          const past = key < todayKey;
          const canBook = selectable && !hasBlocked && !past;
          // 예약 불가 이름은 각 항목의 시작일과 달의 첫날에만 — 이어지는 날은 빗금으로 이어 보인다.
          const isBlockedRunStart = hasBlocked && (!blockedSet.has(prevKey(key)) || day === 1);
          const startingBlocked =
            blockedEvs.find((e) => e.date === key) ?? (isBlockedRunStart ? blockedEvs[0] : undefined);
          const nonBlocked = evs.filter((e) => e.status !== 'blocked');
          const cls = ['day', past && 'past', hasBlocked && 'no', isToday && 'today'].filter(Boolean).join(' ');
          const inner = (
            <>
              <span>{day}</span>
              {(startingBlocked || nonBlocked.length > 0) && (
                <span className="flex w-full min-w-0 flex-col items-start gap-[3px]">
                  {startingBlocked && (
                    <span className="ev no" title={displayLabel(startingBlocked)}>
                      {displayLabel(startingBlocked)}
                    </span>
                  )}
                  {nonBlocked.map((e, j) => (
                    <span key={j} className={`ev w-full min-[861px]:w-auto ${e.status}`} title={displayLabel(e)}>
                      {displayLabel(e)}
                    </span>
                  ))}
                </span>
              )}
            </>
          );

          if (canBook) {
            return (
              <button key={i} type="button" className={cls} aria-pressed={isSelected} onClick={() => pick(key, evs)}>
                {inner}
              </button>
            );
          }
          // 예약 불가(blocked) 또는 과거 → 클릭 불가(정보 표시)
          return (
            <div key={i} className={cls}>
              {inner}
              {hasBlocked && <span className="sr-only">{statusLabel.blocked}</span>}
            </div>
          );
        })}
      </div>

      {monthList.size > 0 && (
        <ul className="cal-list min-[861px]:hidden">
          {[...monthList.values()].map((r) => (
            <li key={`${r.status}${r.label}`}>
              <b>
                {dayRuns(r.days)}
                {DAY_UNIT[locale]}
              </b>
              <span>
                {r.label}
                {r.status === 'blocked' && r.label !== statusLabel.blocked && <small> · {statusLabel.blocked}</small>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* 범례 — 구분 3종(투어·프로그램/특별 일정/예약 불가). 텍스트는 입력한 그대로 표시된다. */}
      <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-fog">
        {(['tour', 'special', 'blocked'] as Status[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className={`h-3 w-4 rounded-[3px] ${
                s === 'tour'
                  ? 'bg-white'
                  : s === 'special'
                    ? 'shadow-[inset_0_0_0_2px_#fff]'
                    : 'bg-[repeating-linear-gradient(135deg,#1d2326_0_3px,#6b787e_3px_5px)]'
              }`}
            />
            {statusLabel[s]}
          </span>
        ))}
      </div>
      {selectable && <p className="mt-1.5 text-[14px] leading-snug text-fog">{t('legendHint').replace(/^·\s*/, '')}</p>}
    </div>
  );
}
