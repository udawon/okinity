'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import ScheduleCalendar from './ScheduleCalendar';
import ReservationForm from './ReservationForm';
import { FISHING_CLASS_KEYS, parsePeopleParam } from '@/lib/tour';
import type { ScheduleItem } from '@/lib/content';
import type { ReserveOption } from '@/lib/tour-options';
import { formatDateKeyLong } from '@/lib/okinawa-date';

type Status = ScheduleItem['status'];

/**
 * 예약 플래너 — 일정표(좌)와 예약 폼(우)을 장비 한 대로 통합.
 * 비어 있는(상품 미등록) 미래 날짜를 클릭하면 우측 패널에 해당 날짜가 고정된 예약 폼이 뜨고,
 * 사용자가 투어를 대분류→중분류로 골라 문의한다. 상품이 박힌 날짜는 정보 표시(클릭 불가).
 */
export default function ReservePlanner({
  items,
  locale,
  statusLabel,
  tourTimes,
  tourOptions
}: {
  items: ScheduleItem[];
  locale: string;
  statusLabel: Record<Status, string>;
  /** 투어별 가능 시간대(어드민 tour_times 설정) — 예약 폼 시간대 선택지로 전달. */
  tourTimes?: Record<string, string[]>;
  /** 투어별 선택 옵션(어드민 투어 상세) — 예약 폼 옵션 칸. 옵션 없는 투어는 키 없음. */
  tourOptions?: Record<string, ReserveOption[]>;
}) {
  const t = useTranslations('reservation');
  const [selected, setSelected] = useState<{ key: string; events: ScheduleItem[] } | null>(null);
  const selectedKey = selected?.key ?? null;
  const panelRef = useRef<HTMLDivElement>(null);

  // 휴대폰에서는 달력 아래에 신청 칸이 있어 날짜를 눌러도 바뀐 줄 모른다 → 신청 칸으로 부드럽게 내려 준다.
  // (넓은 화면은 바로 옆에 보이므로 움직이지 않는다)
  useEffect(() => {
    if (!selectedKey || window.matchMedia('(min-width: 1101px)').matches) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panelRef.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }, [selectedKey]);

  // 투어 상세 '예약 문의하기'에서 넘어온 슬러그(?tour=) → 폼 대분류·중분류 사전 선택.
  const searchParams = useSearchParams();
  const initialSlug = searchParams.get('tour') ?? undefined;
  // 상세에서 고른 낚시 클래스(?class=) → 폼 클래스 사전 선택. 화이트리스트 외 값은 무시.
  const rawClass = searchParams.get('class');
  const initialClass = FISHING_CLASS_KEYS.find((k) => k === rawClass);
  // 상세 예약 카드에서 정한 인원(?people=) → 폼 인원 기본값. 범위 밖이면 기본값(2명).
  const initialPeople = parsePeopleParam(searchParams.get('people'));
  // 상세에서 고른 옵션(?option=) — 폼이 그 투어의 옵션 목록에 있는 값만 받는다.
  const initialOption = searchParams.get('option') ?? undefined;

  // 고른 날짜 그대로 표시 — new Date('YYYY-MM-DD')(UTC 자정)는 미국 등에서 하루 전으로 보인다.
  const dateLong = selectedKey ? formatDateKeyLong(selectedKey, locale) : '';

  // 선택한 날짜에 이미 잡혀 있는 일정(예약 불가 제외 — 그런 날짜는 선택 자체가 안 됨)을
  // 폼에 정보로 전달. 한국어(ko)는 입력 원문 그대로, EN/JA는 한글 포함 텍스트를 상태별
  // 번역 라벨로 대체(달력 표시 규칙과 동일 — ScheduleCalendar 참조).
  const scheduled = selected?.events.map((e) => ({
    program:
      locale !== 'ko' && /[가-힣]/.test(e.program) ? statusLabel[e.status] : e.program
  }));

  return (
    <div className="unit" data-panel>
      <div className="face book">
        {/* 달력 (빈 날짜 선택 가능) */}
        <div className="cell">
          <ScheduleCalendar
            items={items}
            locale={locale}
            statusLabel={statusLabel}
            selectable
            selectedKey={selectedKey}
            onSelectDate={(key, events) => setSelected({ key, events })}
          />
        </div>

        {/* 예약 신청 — 날짜를 누르면 휴대폰에서는 이 칸으로 내려온다 */}
        <div ref={panelRef} className="cell scroll-mt-[calc(var(--bar)+8px)] !p-0">
          {!selectedKey ? (
            <div className="flex h-full flex-col justify-center px-6 py-12">
              <p className="text-[30px] font-extrabold leading-tight tracking-tight">{t('pickPromptTitle')}</p>
              <p className="mt-3 text-[16px] leading-relaxed text-[#d3dde1]">
                {/* 레이아웃: 좁은 화면은 달력이 위, 넓은 화면은 왼쪽이므로 안내 방향을 맞춘다 */}
                <span className="min-[1101px]:hidden">{t('pickHint', { where: t('pickHintAbove') })}</span>
                <span className="hidden min-[1101px]:inline">{t('pickHint', { where: t('pickHintLeft') })}</span>
              </p>
            </div>
          ) : (
            <ReservationForm
              key={selectedKey}
              lockedDateKey={selectedKey ?? undefined}
              lockedDateLabel={dateLong}
              scheduled={scheduled}
              initialSlug={initialSlug}
              initialClass={initialClass}
              initialPeople={initialPeople}
              initialOption={initialOption}
              tourTimes={tourTimes}
              tourOptions={tourOptions}
              onReset={() => setSelected(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
