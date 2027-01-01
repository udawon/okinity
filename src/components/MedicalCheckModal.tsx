'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import Icon from './tour/icons';

type Group = { title: string; items: string[] };

/**
 * 메디컬 체크 팝업 — 다이빙·스노클링·PADI 예약 문의의 첫 확인 단계.
 * 모든 영역을 확인하면 [다음]으로 가예약 확인 팝업(BookingConfirmModal)으로 넘어간다(여기서 직접 보내지 않음).
 */
export default function MedicalCheckModal({
  onCancel,
  onNext
}: {
  onCancel: () => void;
  onNext: () => void;
}) {
  const t = useTranslations('medical');
  // 안전 체크리스트 — 6개 그룹(번역 카탈로그). 펼쳐 읽고 그룹 단위로 '모두 맞습니다' 확인.
  const GROUPS = t.raw('groups') as Group[];
  const TOTAL = GROUPS.length;

  // 모달을 document.body로 포털 — 예약 폼 패널의 backdrop-blur(backdrop-filter)가
  // position:fixed의 기준(containing block)을 패널로 바꿔, 포털 없이는 모달이 폼 칼럼에
  // 갇혀 화면을 덮지 못한다. 마운트 후에만 포털(SSR 안전).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // 한 번에 하나만 열림(다른 영역은 자동으로 닫혀 집중 유도).
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState<Set<number>>(new Set());

  const toggleOpen = (i: number) => setOpenIndex((cur) => (cur === i ? null : i));

  // '모두 맞습니다' 체크 시: 그룹을 확인 처리하고, 현재 아코디언을 닫은 뒤 다음 미확인 그룹을
  // 자동으로 펼친다(자연스러운 순차 진행). 체크 해제 시에는 전진하지 않고 펼침을 유지(수정 의도).
  const toggleConfirm = (i: number) => {
    const checking = !confirmed.has(i);
    const next = new Set(confirmed);
    checking ? next.add(i) : next.delete(i);
    setConfirmed(next);
    if (!checking) return;
    // i 이후의 미확인 그룹을 우선 탐색, 없으면 처음부터 i 이전까지 탐색. 모두 확인됐으면 닫음(null).
    let target: number | null = null;
    for (let k = i + 1; k < TOTAL; k++) if (!next.has(k)) { target = k; break; }
    if (target === null) for (let k = 0; k < i; k++) if (!next.has(k)) { target = k; break; }
    setOpenIndex(target);
  };

  const allConfirmed = confirmed.size === TOTAL;
  const pct = Math.round((confirmed.size / TOTAL) * 100);
  const bold = { b: (chunks: React.ReactNode) => <strong>{chunks}</strong> };

  const modal = (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center overflow-y-auto bg-black/70 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="medical-title" className="flex h-dvh w-full max-w-[560px] flex-col overflow-hidden bg-rub sm:h-auto sm:max-h-[90vh] sm:rounded-[20px]">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-5 pb-3 pt-4">
          <h2 id="medical-title" className="text-[23px] font-extrabold leading-tight">{t('title')}</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('close')}
            className="grid h-11 w-11 place-items-center rounded-[10px] bg-key text-[17px] font-extrabold hover:bg-white hover:text-rub"
          >
            ✕
          </button>
        </div>

        {/* 본문(스크롤) */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-5">
          <div className="rounded-xl bg-rub2 p-4 text-[15px] leading-relaxed text-[#d3dde1] [&_strong]:font-extrabold [&_strong]:text-white">
            <p>{t.rich('intro1', bold)}</p>
            <p className="mt-2">{t.rich('intro2', bold)}</p>
            <p className="mt-2">{t.rich('intro3', bold)}</p>
          </div>

          <div className="mt-3 space-y-[5px]">
            {GROUPS.map((g, gi) => {
              const open = openIndex === gi;
              const conf = confirmed.has(gi);
              return (
                <div
                  key={gi}
                  className="overflow-hidden rounded-xl bg-rub2 [&>button:focus-visible]:rounded-xl [&>button:focus-visible]:outline-offset-[-3px]"
                >
                  {/* 아코디언 헤더 */}
                  <button
                    type="button"
                    onClick={() => toggleOpen(gi)}
                    aria-expanded={open}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-key"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-md text-[15px] font-extrabold ${
                          conf ? 'bg-fin text-rub' : 'bg-key text-fog'
                        }`}
                      >
                        {conf ? <Icon name="check" className="h-4 w-4" strokeWidth={3.4} /> : gi + 1}
                      </span>
                      <span className="text-[17px] font-extrabold leading-tight">{g.title}</span>
                      <span className="shrink-0 text-[14px] text-fog">
                        {t('itemsCount', { count: g.items.length })}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {conf && (
                        <span className="text-[14px] font-extrabold text-fin">
                          {t('confirmed')}
                        </span>
                      )}
                      <Icon name="chevron" className={`h-5 w-5 text-fog transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={2.4} />
                    </span>
                  </button>

                  {/* 아코디언 본문 — 펼쳤을 때만 항목·체크박스 노출(접힌 상태에선 체크 불가) */}
                  {open && (
                    <div className="px-4 pb-4 pt-2">
                      <ul className="space-y-2.5 text-[16px] leading-relaxed">
                        {g.items.map((it, ii) => (
                          <li key={ii} className="flex gap-2">
                            <span className="mt-[11px] h-1 w-1 shrink-0 rounded-full bg-fog" />
                            <span>{it}</span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => toggleConfirm(gi)}
                        aria-pressed={conf}
                        className={`mt-4 flex min-h-[56px] w-full items-center gap-3 rounded-[10px] px-4 py-2.5 text-left transition-colors ${
                          conf ? 'bg-fin text-rub' : 'bg-key hover:bg-[#3d4a51]'
                        }`}
                      >
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded text-[15px] font-extrabold ${
                            conf ? 'bg-rub text-fin' : 'border-2 border-fog text-transparent'
                          }`}
                        >
                          <Icon name="check" className="h-4 w-4" strokeWidth={3.4} />
                        </span>
                        <span className="text-[16px] font-extrabold leading-tight">{t('noneApply')}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 푸터(고정) */}
        <div className="bg-rub px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_24px_#0b0e10] sm:px-5">
          <div className="mb-2 flex items-center justify-between text-[15px]">
            <span className="font-extrabold">
              {t('progress', { done: confirmed.size, total: TOTAL })}
            </span>
            {!allConfirmed && <span className="text-fog">{t('progressHint')}</span>}
          </div>
          <div className="mb-3 h-2 overflow-hidden rounded-full bg-key">
            <div
              className="h-full bg-fin transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[60px] rounded-xl bg-key px-6 text-[17px] font-extrabold hover:bg-white hover:text-rub"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!allConfirmed}
              className="go"
            >
              {t('next')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return mounted ? createPortal(modal, document.body) : null;
}
