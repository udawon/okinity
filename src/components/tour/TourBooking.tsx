'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { cdnMedia } from '@/lib/media';
import { offText, offYen, periodText, type SeaEvent } from '@/lib/events';
import { formatKrw, formatYen } from '@/lib/money';
import {
  FISHING_CLASS_KEYS,
  approxKrw,
  estimateTotal,
  maxPeopleOf,
  startingPrice,
  type FishingClassKey,
  type TourClasses,
  type TourPricing
} from '@/lib/tour';
import {
  clampPeople,
  findOption,
  optionPeopleRange,
  optionPeopleRule,
  pricingWithOption,
  type TourOption
} from '@/lib/tour-options';
import Reading from '@/components/Reading';
import Photo from '@/components/Photo';
import Whale from '@/components/ask/Whale';
import { openAsk } from '@/components/ask/open-ask';
import { priceHeadline } from '@/lib/reading';
import Icon from './icons';

/**
 * 투어 상세의 예약 영역 — 클래스(낚시)·옵션·인원 선택을 본문 카드·예약 카드·모바일 하단 바가 공유한다.
 * 날짜는 여기서 고르지 않는다(예약 달력 /reserve 의 역할). 선택값은 ?tour=&class=&option=&people= 로 넘긴다.
 */

type BookingState = {
  cls: FishingClassKey;
  setCls: (c: FishingClassKey) => void;
  /** 고른 옵션(옵션이 없는 투어면 undefined). */
  option: TourOption | undefined;
  /** 옵션을 바꾸면 인원이 그 옵션의 최소 인원보다 적지 않게 올린다. */
  selectOption: (key: string) => void;
  people: number;
  setPeople: (n: number) => void;
};

const BookingContext = createContext<BookingState | null>(null);

export function TourBookingProvider({ options = [], children }: { options?: TourOption[]; children: ReactNode }) {
  const [cls, setCls] = useState<FishingClassKey>('middle');
  const [optionKey, setOptionKey] = useState(options[0]?.key ?? '');
  // 처음 인원 = 2명(첫 옵션의 최소~최대 안으로. 예: 1인 단독 옵션이 맨 위면 1명)
  const [people, setPeople] = useState(() => {
    const r = optionPeopleRange(options[0]);
    return clampPeople(2, r.min, r.max);
  });
  const value = useMemo(() => {
    const option = findOption(options, optionKey);
    const selectOption = (key: string) => {
      const next = findOption(options, key);
      if (!next) return;
      setOptionKey(key);
      const r = optionPeopleRange(next);
      setPeople((p) => clampPeople(p, r.min, r.max));
    };
    return { cls, setCls, option, selectOption, people, setPeople };
  }, [cls, optionKey, options, people]);
  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

function useBooking(): BookingState {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error('TourBookingProvider 안에서만 사용할 수 있습니다.');
  return ctx;
}

/** 예약 카드·하단 바가 공통으로 받는 요금 정보(서버에서 계산해 직렬화 가능한 값만). */
export type BookingInfo = {
  slug: string;
  pricing: TourPricing;
  /** 가격 안내 글(요금 방식이 text 이거나 숫자가 없을 때 표시). */
  priceText: string;
  /** 낚시 클래스별 가격 글(비었으면 null). */
  classPrices: Record<FishingClassKey, string> | null;
  hasClasses: boolean;
  /** 선택 옵션(손님 언어 이름, 2개 이상일 때만 — 없으면 빈 배열). */
  options: TourOption[];
  /** 투어 시간대(어드민 '투어 시간대'). */
  times: string[];
  /** 자유 출발형 등 출발 안내 글. */
  startNote: string;
  /** 1엔 = N원(한국어 페이지에서만 전달, 그 외 null). */
  rate: number | null;
  kakaoUrl: string;
};

/** 선택 상태에 따른 요금 표시 계산 — 카드와 하단 바가 같은 결과를 쓴다. */
function usePriceView(info: BookingInfo) {
  const t = useTranslations('tourDetail');
  const locale = useLocale();
  const { cls, option, people } = useBooking();
  const clsKey = info.hasClasses ? cls : '';
  const clsLabel = cls === 'middle' ? t('classMiddle') : t('classLuxury');
  // 옵션에 1인 요금이 있으면 그 요금 × 인원(투어 요금 방식 대신)
  const pricing = pricingWithOption(info.pricing, option);
  const optionPriced = option?.pricePerPerson != null;
  // 옵션 인원 범위(최대 인원이 없으면 제한 없음)
  const { min } = optionPeopleRange(option);
  const optionMax = option?.maxPeople != null ? optionPeopleRange(option).max : null;

  const from = startingPrice(pricing, clsKey);
  const total = estimateTotal(pricing, people, clsKey);
  const max = maxPeopleOf(pricing, clsKey);
  const calculable = from != null;

  let label = t('bookLabelPrice');
  let main = info.priceText;
  if (pricing.priceMode === 'inquiry') {
    main = t('bookInquiry');
  } else if (pricing.priceMode === 'perPerson' && from != null) {
    label = optionPriced ? t('bookLabelOption', { option: option!.name }) : t('bookLabelPerPerson');
    main = formatYen(from, locale);
  } else if (pricing.priceMode === 'boat' && from != null) {
    label = info.hasClasses ? t('bookLabelBoatClass', { cls: clsLabel }) : t('bookLabelBoat');
    main = t('bookFrom', { price: formatYen(from, locale) });
  } else if (info.classPrices && info.classPrices[cls]) {
    label = t('bookLabelClass', { cls: clsLabel });
    main = info.classPrices[cls];
  }

  const krw = (yen: number) => (info.rate ? formatKrw(approxKrw(yen, info.rate)) : null);
  return { label, main, from, total, max, min, optionMax, calculable, krw, locale, clsLabel, pricing };
}

function reserveHref(
  info: BookingInfo,
  sel: { cls: FishingClassKey; option: TourOption | undefined; people: number },
  calculable: boolean
) {
  const q = new URLSearchParams({ tour: info.slug });
  if (info.hasClasses) q.set('class', sel.cls);
  if (sel.option) q.set('option', sel.option.key);
  if (calculable) q.set('people', String(sel.people));
  return `/reserve?${q.toString()}`;
}

/** 금액 한 줄 — 긴 문장이면 첫 금액만 먼저 보이고 문장은 아래에. 숫자가 없는 값은 굵은 글씨. */
function PriceText({ value }: { value: string }) {
  const { head, full } = priceHeadline(value);
  return (
    <>
      <Reading value={head} className={head.length > 14 ? 'long' : ''} />
      {full && <span className="full">{full}</span>}
    </>
  );
}

export type Asked = { ask: string; answer: string };
/** 처음에 보이는 물음 수 — 카카오톡 단추가 화면 밖으로 밀려나지 않게 */
const ASKED_FIRST = 3;

/** 카카오톡으로 묻기 바로 위에서 먼저 답한다. 하나를 열면 다른 하나는 닫힌다. */
function AskedCell({ asked }: { asked: Asked[] }) {
  const tNav = useTranslations('nav');
  const [all, setAll] = useState(false);
  if (!asked.length) return null;
  return (
    <section id="asked" className="cell asks" data-edit="go:faq">
      <h2 className="field-label">{tNav('faq')}</h2>
      {asked.map((q, i) => (
        <details key={q.ask} name="asked" hidden={!all && i >= ASKED_FIRST}>
          <summary>
            {q.ask}
            <Icon name="chevron" className="h-5 w-5 shrink-0" strokeWidth={2.6} />
          </summary>
          <p className="user-text whitespace-pre-line">{q.answer}</p>
        </details>
      ))}
      <div className="asks-end">
        {!all && asked.length > ASKED_FIRST && (
          <button type="button" onClick={() => setAll(true)}>
            질문 {asked.length - ASKED_FIRST}개 더 보기
          </button>
        )}
        {/* 떠 있는 고래상어가 이 카드를 가리지 않게, 여기서는 카드 안에 있다 */}
        <button type="button" className="asks-whale" onClick={openAsk}>
          <Whale />
          직접 물어보기
        </button>
      </div>
    </section>
  );
}

/** 오른쪽(휴대폰은 본문 끝) 예약 카드 — 다이브 컴퓨터 한 대. */
export function BookingCard({ info, asked = [], event }: { info: BookingInfo; asked?: Asked[]; event?: SeaEvent }) {
  const t = useTranslations('tourDetail');
  const { cls, setCls, option, selectOption, people, setPeople } = useBooking();
  const v = usePriceView(info);
  // 구간 요금은 최대 인원 +1 까지 올려 '초과 시 문의' 안내를 보여주고, 제한이 없으면 20명까지.
  // 인원 상한 — 옵션 최대 인원이 있으면 그 이상 못 고름. 배 요금 구간은 초과 안내를 위해 +1까지.
  const cap = v.optionMax ?? (v.max != null ? v.max + 1 : 20);
  const over = v.calculable && v.total == null && v.max != null && people > v.max;

  // 행사 할인 — 합계를 셀 수 있을 때만 빠진 금액까지 말한다
  const sum = v.total ?? (people === 1 ? v.from : null);
  const cut = event && v.calculable ? offYen(event.off, people, sum) : null;

  // 카드가 화면보다 길면 아래쪽(예약·질문·카카오톡)이 화면에 붙어 있게 — 높이를 알려 주면 .tour-book 이 맞춘다
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const aside = el?.parentElement;
    if (!el || !aside) return;
    const ro = new ResizeObserver(() => aside.style.setProperty('--h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div data-panel ref={box}>
      <div className="unit">
        <div className="face meter">
          {info.options.length > 0 && (
            <fieldset className="cell">
              <legend className="sr-only">{t('optionTitle')}</legend>
              <div className="chips">
                {info.options.map((o) => (
                  <button key={o.key} type="button" aria-pressed={option?.key === o.key} onClick={() => selectOption(o.key)}>
                    {o.name}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {info.hasClasses && (
            <fieldset className="cell">
              <legend className="sr-only">{t('classTitle')}</legend>
              <div className="chips">
                {FISHING_CLASS_KEYS.map((k) => (
                  <button key={k} type="button" aria-pressed={cls === k} onClick={() => setCls(k)}>
                    {k === 'middle' ? t('classMiddle') : t('classLuxury')}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <div className="cell" data-edit={info.times.length || !info.startNote ? 'go:times' : `tour/${info.slug}:#facts`}>
            <div className="field-label">{t('bookTimes')}</div>
            {info.times.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2.5">
                {info.times.map((time) => (
                  <span key={time} className="text-[27px]">
                    <Reading value={time} />
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-[16px] leading-relaxed">{info.startNote || t('bookTimesAsk')}</p>
            )}
          </div>

          {v.calculable && (
            <div className="cell sum">
              <div>
                <span className="field-label">{t('bookPeople')}</span>
                <div className="stepper">
                  <button
                    type="button"
                    onClick={() => setPeople(Math.max(v.min, people - 1))}
                    disabled={people <= v.min}
                    aria-label={t('peopleDec')}
                  >
                    −
                  </button>
                  <output aria-live="polite">
                    <Reading value={t('peopleCount', { n: people })} />
                  </output>
                  <button
                    type="button"
                    onClick={() => setPeople(Math.min(cap, people + 1))}
                    disabled={people >= cap}
                    aria-label={t('peopleInc')}
                  >
                    +
                  </button>
                </div>
              </div>
              {over && <p className="self-end text-right text-[15px] font-extrabold leading-snug">{t('bookOverMax', { max: v.max! })}</p>}
              {option && <OptionPeopleNote option={option} />}
            </div>
          )}

          {event && (
            <div className="cell event-cell">
              <b>{event.benefit}</b>
              <p>
                <Link href={`/events/${event.id}`}>{event.title}</Link>, {periodText(event.from, event.to)} 오시는 분께
              </p>
            </div>
          )}

          {/* 요금은 고르고 난 다음에 차분하게 — 앞세우지 않는다(2026-12-26 원님 결정) */}
          <div className="cell fare">
            <span className="field-label">{v.label}</span>
            <div className="price">
              <PriceText value={v.main || t('bookInquiry')} />
            </div>
            {v.pricing.priceMode === 'perPerson' && v.pricing.priceSolo != null && (
              <>
                <span className="field-label">{t('bookSolo')}</span>
                <div className="price">
                  <Reading value={formatYen(v.pricing.priceSolo, v.locale)} />
                </div>
              </>
            )}
            {v.total != null && people > 1 && (
              <>
                <span className="field-label">{t('bookTotal')}</span>
                <div className="price">
                  <Reading value={formatYen(v.total, v.locale)} />
                </div>
              </>
            )}
            {event && offText(event.off) && (
              <>
                <span className="field-label">{cut != null && sum != null ? '행사 기간에는' : event.title}</span>
                <div className="price">
                  {cut != null && sum != null ? <Reading value={formatYen(sum - cut, v.locale)} /> : <b>{offText(event.off)}</b>}
                  {cut != null && sum != null && <span className="full">{offText(event.off)}</span>}
                </div>
              </>
            )}
            {v.from != null && v.krw(v.total ?? v.from) && (
              <p className="krw">{t('krwApprox', { krw: v.krw(v.total ?? v.from)!, rate: info.rate!.toFixed(2) })}</p>
            )}
          </div>

          <Link href={reserveHref(info, { cls, option, people }, v.calculable)} className="go go-flat">
            {t('bookCta')}
          </Link>
          <AskedCell asked={asked} />
          {info.kakaoUrl && (
            <a href={info.kakaoUrl} target="_blank" rel="noreferrer" className="kakao">
              <Icon name="chat" className="h-5 w-5 fill-[#fee500] text-[#fee500]" />
              {t('bookKakao')}
            </a>
          )}
        </div>
      </div>
      <p className="on-water mt-3.5 px-3 text-[14px] leading-relaxed">{t('bookNote')}</p>
    </div>
  );
}

/** 휴대폰 하단 고정 바 — 물어보기와 예약 버튼만. 요금은 늘 떠 있는 자리에 두지 않는다. */
export function MobileBookBar({ info }: { info: BookingInfo }) {
  const t = useTranslations('tourDetail');
  const { cls, option, people } = useBooking();
  const v = usePriceView(info);
  return (
    <div className="book-bar" data-panel>
      {info.kakaoUrl && (
        <a href={info.kakaoUrl} target="_blank" rel="noreferrer" className="ask" aria-label={t('bookKakao')}>
          <Icon name="chat" className="h-6 w-6 fill-[#fee500] text-[#fee500]" />
        </a>
      )}
      <Link href={reserveHref(info, { cls, option, people }, v.calculable)} className="go">
        {t('mobileCta')}
      </Link>
    </div>
  );
}

function DescLines({ text }: { text: string }) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  return (
    <span className="lines">
      {lines.map((l, i) => (
        <span key={i}>{l}</span>
      ))}
    </span>
  );
}

/** 낚시 클래스 카드 — 배 사진·가격·설명. 고르면 카드가 노랑으로 바뀌고 예약 카드와 함께 움직인다. */
export function TourClassCards({
  classes,
  classPrices,
  priceEdit
}: {
  classes: TourClasses;
  classPrices: Record<FishingClassKey, string> | null;
  /** 어드민 "눌러서 고치기"의 이름표 — 배 설명은 네 투어가 함께 쓰지만 가격은 투어마다 다르다 */
  priceEdit?: string;
}) {
  const t = useTranslations('tourDetail');
  const { cls, setCls } = useBooking();
  return (
    <div role="radiogroup" aria-label={t('classTitle')} className="picks" data-panel>
      {FISHING_CLASS_KEYS.map((k) => {
        const c = classes[k];
        return (
          <button key={k} type="button" role="radio" aria-checked={cls === k} onClick={() => setCls(k)}>
            {c.image?.trim() && (
              <Photo src={cdnMedia(c.image)} alt="" sizes="(max-width: 860px) 62vw, 45vw" loading="lazy" decoding="async" />
            )}
            <b>{k === 'middle' ? t('classMiddle') : t('classLuxury')}</b>
            {classPrices?.[k] && (
              <span className="price" data-edit={priceEdit}>
                <PriceText value={classPrices[k]} />
              </span>
            )}
            <DescLines text={c.description.trim() || t('classPreparing')} />
          </button>
        );
      })}
    </div>
  );
}

/** 선택 옵션 카드(예: 일반 / 프라이빗) — 1인 요금·최소 인원·설명. 선택은 예약 카드와 공유. */
export function TourOptionCards({ options }: { options: TourOption[] }) {
  const t = useTranslations('tourDetail');
  const locale = useLocale();
  const { option, selectOption } = useBooking();
  return (
    <div role="radiogroup" aria-label={t('optionTitle')} className="picks" data-panel>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={option?.key === o.key} onClick={() => selectOption(o.key)}>
          <b>{o.name}</b>
          {o.pricePerPerson != null && (
            <span className="price">
              <Reading value={t('optionPerPerson', { price: formatYen(o.pricePerPerson, locale) })} />
            </span>
          )}
          <span className="rule">{peopleRuleLabel(t, o)}</span>
          <DescLines text={o.description} />
        </button>
      ))}
    </div>
  );
}

type TourDetailT = ReturnType<typeof useTranslations<'tourDetail'>>;

/** 옵션 카드의 인원 규칙 — "N명부터" / "N~M명" / "N명만". */
function peopleRuleLabel(t: TourDetailT, o: TourOption): string {
  const r = optionPeopleRule(o);
  if (r.kind === 'range') return t('optionRange', { min: r.min, max: r.max });
  if (r.kind === 'only') return t('optionOnly', { n: r.n });
  return t('optionFrom', { n: r.n });
}

/** 예약 카드 인원 아래 안내 — 최소 2명 이상이거나 최대 인원이 있을 때만. */
function OptionPeopleNote({ option }: { option: TourOption }) {
  const t = useTranslations('tourDetail');
  const r = optionPeopleRule(option);
  const text =
    r.kind === 'range'
      ? t('optionRangeNote', { name: option.name, min: r.min, max: r.max })
      : r.kind === 'only'
        ? t('optionOnlyNote', { name: option.name, n: r.n })
        : r.n > 1
          ? t('optionMinNote', { name: option.name, n: r.n })
          : '';
  return text ? <p className="col-span-2 text-[14px] text-fog">{text}</p> : null;
}
