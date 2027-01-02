'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ACTIVITIES } from './ocean-home-data';
import { TOUR_NAME_NAV_KEY, FISHING_CLASS_KEYS, type FishingClassKey } from '@/lib/tour';
import { clampPeople, findOption, optionPeopleRange, optionPeopleRule, type ReserveOption } from '@/lib/tour-options';
import { formatDateKeyLong, okinawaTodayKey } from '@/lib/okinawa-date';
import { buildProduct } from '@/lib/inquiry-product';
import { formatYen } from '@/lib/money';
import { MEDICAL_MARKER } from '@/lib/inquiries/types';
import { bookingSummaryRows, joinTourLabel, nextSubmitStep, sendsMedicalMarker, type SummaryField } from '@/lib/booking-confirm';
import MedicalCheckModal from './MedicalCheckModal';
import BookingConfirmModal from './BookingConfirmModal';
import { site } from '@/config/site.config';
import { readSourceMemory } from '@/lib/source-memory';
import { eventForBooking, eventForTour, offText, periodText } from '@/lib/events';
import { useLiveEvents } from './event/live-events';

// 문의 내역(product)에 실리는 클래스 표기 — 운영자가 읽는 한국어 고정값(표시 라벨만 i18n).
const FISHING_CLASS_PRODUCT: Record<FishingClassKey, string> = {
  middle: '미들 클래스',
  luxury: '럭셔리 클래스'
};

const inputCls = 'field';
const labelCls = 'field-label';
const selectCls = 'field app-select app-select-dark';

type SubmitState = 'idle' | 'submitting' | 'success' | 'error';

// 가예약 확인 팝업 요약 줄의 라벨(번역 키)
const SUMMARY_LABEL_KEY: Record<SummaryField, string> = {
  date: 'confirmDate',
  tour: 'confirmTour',
  time: 'confirmTime',
  people: 'confirmPeople',
  email: 'confirmEmail',
  contact: 'confirmContact'
};

/**
 * 공통 예약 문의 폼 — /reserve의 예약 플래너(ReservePlanner)가 사용.
 * 투어를 대분류(ACTIVITIES.title) → 중분류(tours[].name)로 선택한다.
 * - lockedDateKey 지정: 캘린더에서 고른 날짜 고정(날짜 입력칸 숨김)
 * - 미지정: 날짜 직접 선택(선택 입력) 모드
 */
export default function ReservationForm({
  lockedDateKey,
  lockedDateLabel,
  scheduled,
  initialSlug,
  initialClass,
  initialPeople,
  initialOption,
  tourTimes,
  tourOptions,
  onReset
}: {
  lockedDateKey?: string;
  lockedDateLabel?: string;
  /** 선택한 날짜에 이미 예정된 일정(정보 표시용 — 입력 원문 그대로). */
  scheduled?: { program: string }[];
  /** 투어 상세에서 넘어온 슬러그 — 대분류·중분류를 사전 선택(없거나 매칭 실패 시 빈 값). */
  initialSlug?: string;
  /** 투어 상세에서 고른 낚시 클래스 — 슬러그가 낚시 투어일 때만 클래스 사전 선택. */
  initialClass?: FishingClassKey;
  /** 투어 상세 예약 카드에서 정한 인원 — 인원 입력칸 기본값(없으면 2명). */
  initialPeople?: number;
  /** 투어 상세에서 고른 옵션 key — 그 투어의 옵션 목록에 있을 때만 사전 선택. */
  initialOption?: string;
  /** 투어별 가능 시간대(어드민 tour_times 설정, slug → 텍스트 배열). 미설정 투어는 '개별 문의' 안내. */
  tourTimes?: Record<string, string[]>;
  /** 투어별 선택 옵션(slug → 목록). 옵션 있는 투어를 고르면 옵션 칸이 필수로 나온다. */
  tourOptions?: Record<string, ReserveOption[]>;
  /** 성공 후 동작(예: 플래너에서 날짜 선택 해제). 없으면 폼 내부에서 새 문의로 초기화. */
  onReset?: () => void;
}) {
  const t = useTranslations('reservation');
  const tNav = useTranslations('nav');
  const locale = useLocale();
  // 슬러그가 속한 대분류를 찾아 초기 선택값으로 사용(매칭 실패 시 빈 폼).
  const presetCat = initialSlug
    ? ACTIVITIES.find((a) => a.tours.some((t) => t.slug === initialSlug))
    : undefined;
  const [catId, setCatId] = useState(presetCat?.id ?? '');
  const [slug, setSlug] = useState(presetCat ? (initialSlug as string) : '');
  const [fishingClass, setFishingClass] = useState<FishingClassKey | ''>(
    presetCat?.id === 'fishing' ? (initialClass ?? '') : ''
  );
  const [optionKey, setOptionKey] = useState(
    presetCat && findOption(tourOptions?.[initialSlug as string] ?? [], initialOption) ? (initialOption as string) : ''
  );
  const [state, setState] = useState<SubmitState>('idle');
  // 완료 화면 표시값 — 모두 손님 언어(운영자용 한국어 product 를 보이지 않는다)
  const [done, setDone] = useState<{ tourLabel: string; dateLabel: string } | null>(null);
  // 서버가 옵션 인원 조건으로 거절한 경우의 허용 범위(그 밖의 실패는 null)
  const [rangeError, setRangeError] = useState<{ min: number; max: number } | null>(null);
  const [medOpen, setMedOpen] = useState(false);
  // 메디컬 체크를 한 번 마치면 폼 초기화 전까지 기억 — 가예약 팝업에서 수정하러 돌아갔다 다시 보내도 재체크 없음
  const [medicalDone, setMedicalDone] = useState(false);
  // 가예약 확인 팝업(열렸을 때만 요약 줄 보관)
  const [confirmRows, setConfirmRows] = useState<{ label: string; value: string }[] | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  // 접수 완료 화면을 화면 가운데로 — 휴대폰에서 긴 폼이 짧은 완료 화면으로 바뀌면 스크롤 위치가 그대로라
  // "가예약이 접수되었어요" 제목이 화면 위로 밀려 보이지 않는다.
  useEffect(() => {
    if (state !== 'success') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    successRef.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }, [state]);

  const cat = ACTIVITIES.find((a) => a.id === catId);
  // 선택한 투어의 시간대 옵션 — '개별 문의'는 항상 마지막에 붙는 고정 옵션과 값이 겹치므로 목록에서 제외.
  const timeOpts = (slug && tourTimes?.[slug]?.filter((tm) => tm !== '개별 문의')) || [];
  const isFishing = cat?.id === 'fishing';
  // 선택 옵션(예: 일반/프라이빗) — 고른 옵션의 최소 인원이 인원 칸의 하한이 된다.
  const options = (slug && tourOptions?.[slug]) || [];
  const option = findOption(options, optionKey);
  const { min: minPeople, max: maxPeople } = optionPeopleRange(option);
  // 옵션의 인원 규칙 문구 — "N명부터"(1명부터는 생략) / "N~M명" / "N명만"
  const peopleRuleText = (o: ReserveOption) => {
    const r = optionPeopleRule(o);
    if (r.kind === 'range') return t('optionRange', { min: r.min, max: r.max });
    if (r.kind === 'only') return t('optionOnly', { n: r.n });
    return r.n > 1 ? t('optionFrom', { n: r.n }) : '';
  };
  const peopleHint = (() => {
    if (!option) return '';
    const r = optionPeopleRule(option);
    if (r.kind === 'range') return t('optionRangeHint', { name: option.label, min: r.min, max: r.max });
    if (r.kind === 'only') return t('optionOnlyHint', { name: option.label, n: r.n });
    return r.n > 1 ? t('optionMinHint', { name: option.label, n: r.n }) : '';
  })();
  // 이 투어·이 날짜에 받는 행사. 날짜가 기간 밖이면 그렇다고 알린다
  const live = useLiveEvents();
  const [dateKey, setDateKey] = useState('');
  const day = lockedDateKey ?? dateKey;
  const event = eventForBooking(live, slug, day || undefined);
  const missedEvent = !event && slug ? eventForTour(live, slug) : undefined;
  const eventText = event && [event.benefit, offText(event.off)].filter(Boolean).join(', ');
  // 낚시·요트 크루징은 메디컬 체크 불필요(다이빙·스노클링·PADI만 필수).
  const needsMedical = !!cat && cat.id !== 'fishing' && cat.id !== 'yacht';

  // 오늘(오키나와 기준) — 서버·브라우저가 같은 값을 계산한다(하이드레이션 불일치 방지).
  const todayKey = okinawaTodayKey();

  function reset() {
    setState('idle');
    setDone(null);
    setCatId('');
    setSlug('');
    setFishingClass('');
    setOptionKey('');
    setMedicalDone(false);
  }

  // 제출 버튼 클릭 — 필수값 검증 후, 다이빙·스노클링·PADI는 메디컬 체크(처음 한 번)를 거쳐 가예약 확인 팝업으로.
  // 실제 전송은 가예약 확인 팝업의 [확인하고 보내기]에서만 일어난다.
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formRef.current?.reportValidity()) return;
    if (nextSubmitStep(needsMedical, medicalDone) === 'medical') setMedOpen(true);
    else openConfirm();
  }

  function handleMedicalNext() {
    setMedicalDone(true);
    setMedOpen(false);
    openConfirm();
  }

  // 손님 언어 날짜 — 캘린더에서 고른 날짜(이미 손님 언어) 또는 직접 입력한 날짜.
  function dateDisplay(dateValue: string) {
    return lockedDateLabel ?? (dateValue ? formatDateKeyLong(dateValue, locale) || dateValue : t('dateTbd'));
  }

  // 손님 언어 투어 이름 조각 — 종류 · 세부 프로그램 · 클래스/옵션(운영자용 한국어 기록값 product 와 별개).
  function tourDisplayParts() {
    const tour = cat?.tours.find((tr) => tr.slug === slug);
    return [
      cat ? tNav(cat.id) : '',
      tour ? (TOUR_NAME_NAV_KEY[tour.slug] ? tNav(TOUR_NAME_NAV_KEY[tour.slug]) : tour.name) : '',
      isFishing && fishingClass ? (fishingClass === 'middle' ? t('classMiddle') : t('classLuxury')) : '',
      option?.label
    ];
  }

  // 지금 폼에 입력된 값으로 요약을 만들어 가예약 확인 팝업을 연다(이전 전송 실패 안내는 지운다).
  function openConfirm() {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    const peopleN = Number(fd.get('people'));
    const rows = bookingSummaryRows({
      dateLabel: dateDisplay(String(fd.get('date') || '')),
      tour: tourDisplayParts(),
      time: String(fd.get('time') ?? ''),
      people: Number.isFinite(peopleN) && peopleN > 0 ? t('confirmPeopleValue', { n: peopleN }) : '',
      email: String(fd.get('email') ?? ''),
      contact: String(fd.get('contact') ?? ''),
      timeAskLabel: t('timeAsk')
    });
    setState('idle');
    setRangeError(null);
    setConfirmRows([...rows.map((r) => ({ label: t(SUMMARY_LABEL_KEY[r.field]), value: r.value })), ...(event ? [{ label: '행사', value: `${event.title}: ${eventText}` }] : [])]);
  }

  async function doSubmit(medical: boolean) {
    const form = formRef.current;
    if (!form) return;
    setState('submitting');
    setRangeError(null);
    const fd = new FormData(form);
    const tourName = cat?.tours.find((t) => t.slug === slug)?.name ?? '';
    const classLabel = isFishing && fishingClass ? FISHING_CLASS_PRODUCT[fishingClass] : '';
    const product = cat ? buildProduct(cat.title, tourName, classLabel || option?.productLabel) : '';
    const date = lockedDateKey ?? (String(fd.get('date') || '') || undefined);
    const baseMsg = String(fd.get('message') || '');
    const message = medical
      ? `${MEDICAL_MARKER}${baseMsg ? '\n' + baseMsg : ''}`
      : baseMsg;
    try {
      const res = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product,
          date,
          time: fd.get('time'),
          people: fd.get('people'),
          name: fd.get('name'),
          email: fd.get('email'),
          contact: fd.get('contact'),
          message,
          event: event?.id, // 서버가 그날 열린 행사인지 다시 확인해 예약 기록에 붙인다
          ...readSourceMemory(), // 유입처(처음·마지막) — 어드민 예약 목록·알림 메일에 표시
          company: fd.get('company') // 허니팟
        })
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string; min?: number; max?: number };
        setRangeError(body.error === 'people_range' && body.min != null && body.max != null ? { min: body.min, max: body.max } : null);
        throw new Error('failed');
      }
      setConfirmRows(null);
      setDone({ tourLabel: joinTourLabel(tourDisplayParts()), dateLabel: dateDisplay(date ?? '') });
      setState('success');
    } catch {
      setState('error');
    }
  }

  // 전송 실패 안내 — 인원 조건으로 거절됐으면 허용 범위를, 그 밖에는 일반 안내를 보인다.
  const errorText =
    state !== 'error'
      ? null
      : rangeError
        ? rangeError.min === rangeError.max
          ? t('errorPeopleOnly', { n: rangeError.min })
          : t('errorPeopleRange', { min: rangeError.min, max: rangeError.max })
        : t('errorMsg');

  if (state === 'success' && done) {
    return (
      <div ref={successRef} className="flex h-full flex-col justify-center px-6 py-12">
        <svg viewBox="0 0 24 24" className="h-14 w-14 text-fin" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m4 13 5 5L20 6" />
        </svg>
        <p className="phrase mt-5 text-[30px] font-extrabold leading-tight tracking-tight">{t('successTitle')}</p>
        <p className="mt-3 text-[16px] leading-relaxed text-[#d3dde1]">
          {done.dateLabel}
          {done.tourLabel ? ` · ${done.tourLabel}` : ''}
          <br />
          {t('successBody')}
        </p>
        {site.contact.kakaoChannel && (
          <a
            href={site.contact.kakaoChannel}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 inline-flex min-h-[56px] items-center justify-center gap-2 rounded-xl bg-[#FEE500] px-5 text-[17px] font-extrabold tracking-tight text-[#3C1E1E] transition-colors hover:bg-white"
          >
            <svg viewBox="0 0 24 24" fill="#3C1E1E" className="h-5 w-5" aria-hidden="true">
              <path d="M12 4.3C6.9 4.3 2.75 7.5 2.75 11.46c0 2.54 1.7 4.77 4.27 6.03-.19.64-.67 2.3-.77 2.66-.12.45.17.44.35.32.14-.09 2.23-1.5 3.13-2.11.74.11 1.5.16 2.27.16 5.1 0 9.25-3.2 9.25-7.16S17.1 4.3 12 4.3z" />
            </svg>
            {t('successKakao')}
          </a>
        )}
        <button
          type="button"
          onClick={() => (onReset ? onReset() : reset())}
          className="mt-2 min-h-[52px] rounded-xl bg-key px-5 text-[16px] font-extrabold tracking-tight transition-colors hover:bg-white hover:text-rub"
        >
          {onReset ? t('successAnotherDate') : t('successNew')}
        </button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="px-4 pb-5 pt-5 min-[861px]:px-6" noValidate>
      {/* 허니팟 */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      {/* 날짜 — 고정(캘린더) 또는 직접 선택 */}
      {lockedDateKey ? (
        <div>
          <p className="text-[26px] font-extrabold leading-tight tracking-tight text-fin">{lockedDateLabel}</p>
          {scheduled && scheduled.length > 0 && (
            <div className="mt-3 rounded-[10px] bg-rub px-4 py-3">
              <p className="text-[14px] text-fog">
                {t('scheduledTitle')}
              </p>
              <ul className="mt-1.5 space-y-1">
                {scheduled.map((s, i) => (
                  <li key={i} className="user-text text-[16px] font-extrabold">
                    <span>{s.program}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[14px] leading-snug text-fog">{t('freeNote')}</p>
            </div>
          )}
        </div>
      ) : (
        <div>
          <label htmlFor="rf-date" className={labelCls}>
            {t('dateOptional')}
          </label>
          <input id="rf-date" name="date" type="date" min={todayKey} onChange={(e) => setDateKey(e.target.value)} className={`mt-1.5 ${inputCls}`} />
        </div>
      )}

      {/* 대분류 */}
      <div className="mt-4">
        <label htmlFor="rf-cat" className={labelCls}>
          {t('category')} *
        </label>
        <select
          id="rf-cat"
          required
          value={catId}
          onChange={(e) => {
            setCatId(e.target.value);
            setSlug('');
            setFishingClass('');
            setOptionKey('');
          }}
          className={`mt-1.5 ${selectCls}`}
        >
          <option value="" disabled>
            {t('categoryPlaceholder')}
          </option>
          {ACTIVITIES.map((a) => (
            <option key={a.id} value={a.id}>
              {tNav(a.id)}
            </option>
          ))}
        </select>
      </div>

      {/* 중분류 */}
      <div className="mt-4">
        <label htmlFor="rf-tour" className={labelCls}>
          {t('program')} *
        </label>
        <select
          id="rf-tour"
          required
          value={slug}
          disabled={!cat}
          onChange={(e) => {
            setSlug(e.target.value);
            setOptionKey('');
          }}
          className={`mt-1.5 ${selectCls}`}
        >
          <option value="" disabled>
            {cat ? t('programPlaceholder') : t('programPlaceholderEmpty')}
          </option>
          {cat?.tours.map((tr) => (
            <option key={tr.slug} value={tr.slug}>
              {TOUR_NAME_NAV_KEY[tr.slug] ? tNav(TOUR_NAME_NAV_KEY[tr.slug]) : tr.name}
            </option>
          ))}
        </select>
      </div>

      {/* 소분류(클래스) — 낚시 선택 시에만 노출(미들/럭셔리). 문의 내역에 함께 기록. */}
      {isFishing && (
        <div className="mt-4">
          <label htmlFor="rf-class" className={labelCls}>
            {t('classLabel')} *
          </label>
          <select
            id="rf-class"
            required
            value={fishingClass}
            onChange={(e) => setFishingClass(e.target.value as FishingClassKey)}
            className={`mt-1.5 ${selectCls}`}
          >
            <option value="" disabled>
              {t('classPlaceholder')}
            </option>
            {FISHING_CLASS_KEYS.map((key) => (
              <option key={key} value={key}>
                {key === 'middle' ? t('classMiddle') : t('classLuxury')}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 선택 옵션 — 옵션을 등록한 투어(예: 스노클링 일반/프라이빗)만. 문의 내역에 한국어 이름으로 기록. */}
      {options.length > 0 && (
        <div className="mt-4">
          <label htmlFor="rf-option" className={labelCls}>
            {t('optionLabel')} *
          </label>
          <select
            id="rf-option"
            required
            value={optionKey}
            onChange={(e) => {
              setOptionKey(e.target.value);
              // 투어 상세 예약 카드와 같게 — 인원을 그 옵션의 최소~최대 안으로 맞춘다.
              const range = optionPeopleRange(findOption(options, e.target.value));
              const input = formRef.current?.elements.namedItem('people');
              if (input instanceof HTMLInputElement) {
                input.value = String(clampPeople(Number(input.value) || range.min, range.min, range.max));
              }
            }}
            className={`mt-1.5 ${selectCls}`}
          >
            <option value="" disabled>
              {t('optionPlaceholder')}
            </option>
            {options.map((o) => (
              <option key={o.key} value={o.key}>
                {[
                  o.label,
                  o.pricePerPerson != null && t('optionPerPerson', { price: formatYen(o.pricePerPerson, locale) }),
                  peopleRuleText(o)
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 희망 시간대 — 세부 프로그램 선택 후에만 노출. 어드민 설정(tour_times) 시간대가 선택지가 된다 */}
      {slug && (
        <div className="mt-4">
          {timeOpts.length > 0 ? (
            <>
              <label htmlFor="rf-time" className={labelCls}>
                {t('time')}
              </label>
              {/* option value는 입력 원문/한국어 고정(운영자가 읽는 값), '개별 문의' 라벨만 번역.
                  key={slug}로 투어 변경 시 이전 선택이 남지 않게 리셋 */}
              <select
                key={slug}
                id="rf-time"
                name="time"
                defaultValue=""
                className={`mt-1.5 ${selectCls}`}
              >
                <option value="">{t('timePlaceholder')}</option>
                {timeOpts.map((tm) => (
                  <option key={tm} value={tm}>
                    {tm}
                  </option>
                ))}
                <option value="개별 문의">{t('timeAsk')}</option>
              </select>
            </>
          ) : (
            <>
              {/* 시간대 미설정 투어 — 개별 안내 문구 + 고정값 전송 */}
              <span className={labelCls}>{t('time')}</span>
              <p className="mt-1.5 text-[16px] leading-relaxed">
                {t('timeIndividual')}
              </p>
              <input type="hidden" name="time" value="개별 문의" />
            </>
          )}
        </div>
      )}

      {/* 인원 */}
      <div className="mt-4">
        <label htmlFor="rf-people" className={labelCls}>
          {t('people')} *
        </label>
        <input
          id="rf-people"
          name="people"
          type="number"
          required
          min={minPeople}
          max={maxPeople}
          defaultValue={clampPeople(initialPeople ?? 2, minPeople, maxPeople)}
          aria-describedby={peopleHint ? 'rf-people-hint' : undefined}
          className={`mt-1.5 ${inputCls}`}
        />
        {peopleHint && (
          <p id="rf-people-hint" className="mt-1.5 text-[14px] text-fog">
            {peopleHint}
          </p>
        )}
      </div>

      {/* 이름 */}
      <div className="mt-4">
        <label htmlFor="rf-name" className={labelCls}>
          {t('name')} *
        </label>
        <input id="rf-name" name="name" type="text" required className={`mt-1.5 ${inputCls}`} />
      </div>

      {/* 이메일 — 확정/변경/취소 안내 수신용(필수) */}
      <div className="mt-4">
        <label htmlFor="rf-email" className={labelCls}>
          {t('email')} *
        </label>
        <input
          id="rf-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={t('emailPlaceholder')}
          className={`mt-1.5 ${inputCls}`}
        />
      </div>

      {/* 연락처(전화/카카오톡/라인) */}
      <div className="mt-4">
        <label htmlFor="rf-contact" className={labelCls}>
          {t('contact')} *
        </label>
        <input
          id="rf-contact"
          name="contact"
          type="text"
          required
          placeholder={t('contactPlaceholder')}
          className={`mt-1.5 ${inputCls}`}
        />
      </div>

      {/* 요청사항 */}
      <div className="mt-4">
        <label htmlFor="rf-message" className={labelCls}>
          {t('message')}
        </label>
        <textarea
          id="rf-message"
          name="message"
          rows={3}
          placeholder={t('messagePlaceholder')}
          className={`mt-1.5 ${inputCls} min-h-[96px]`}
        />
      </div>

      {(event || missedEvent) && (
        <div className="mt-5 rounded-[10px] bg-rub px-4 py-3" role="status">
          <p className="text-[14px] text-fog">{(event ?? missedEvent)!.title}</p>
          <p className="user-text mt-0.5 text-[16px] font-extrabold leading-snug">
            {event ? eventText : `${periodText(missedEvent!.from, missedEvent!.to)} 오시는 분께 드리는 행사라 고른 날짜에는 해당하지 않아요`}
          </p>
          {event && !day && <p className="mt-1 text-[14px] leading-snug text-fog">{periodText(event.from, event.to)} 오실 때 드려요</p>}
        </div>
      )}

      <button
        type="submit"
        disabled={state === 'submitting'}
        className="go mt-6 w-full"
      >
        {state === 'submitting'
          ? t('submitting')
          : needsMedical
            ? t('submitMedical')
            : t('submit')}
      </button>

      {needsMedical && (
        <p className="mt-4 text-[14px] leading-snug text-fog">
          {t('medicalNote')}
        </p>
      )}

      {/* 팝업이 열려 있으면 오류는 팝업 안에 보인다(같은 안내가 뒤에 겹쳐 읽히지 않게) */}
      {errorText && !confirmRows && (
        <p role="alert" className="mt-4 rounded-[10px] bg-[#c9302c] px-4 py-3 text-[16px] font-extrabold leading-snug">
          {errorText}
        </p>
      )}

      <p className="mt-2 text-[14px] leading-snug text-fog">{t('freeConsult')}</p>

      {medOpen && <MedicalCheckModal onCancel={() => setMedOpen(false)} onNext={handleMedicalNext} />}

      {confirmRows && (
        <BookingConfirmModal
          rows={confirmRows}
          submitting={state === 'submitting'}
          error={errorText}
          onEdit={() => setConfirmRows(null)}
          onConfirm={() => doSubmit(sendsMedicalMarker(needsMedical, medicalDone))}
        />
      )}
    </form>
  );
}
