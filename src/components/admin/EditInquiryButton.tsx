'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { updateInquiry } from '@/app/admin/actions';
import { ACTIVITIES } from '@/components/ocean-home-data';
import { joinMessage, splitMedical, type Inquiry } from '@/lib/inquiries/types';
import { buildProduct, parseProduct } from '@/lib/inquiry-product';

// 자유 입력 보조 제안 목록 — 과거 표준 옵션 + 투어 시간대 미설정 시 기본값('개별 문의').
const TIME_SUGGESTIONS = ['개별 문의', '오전', '오후', '종일', '시간 무관'];
// 옵션·클래스 제안 — 낚시 클래스(고정) + 자주 쓰는 투어 옵션. 투어별 옵션 이름은 자유 입력.
const EXTRA_SUGGESTIONS = ['미들 클래스', '럭셔리 클래스', '일반', '프라이빗'];

const inputCls =
  'mt-1 w-full rounded-button border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none';
const labelCls = 'block text-xs font-medium text-muted';

/**
 * 예약 내용 수정 — 운영자가 양해·합의 후 날짜·시간·투어·인원 등을 변경(확정 예약 포함).
 * 상태·메모·접수시각은 유지.
 */
export default function EditInquiryButton({ inquiry }: { inquiry: Inquiry }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const init = parseProduct(inquiry.product);
  const [catId, setCatId] = useState(init.catId);
  const [slug, setSlug] = useState(init.slug);
  const cat = ACTIVITIES.find((a) => a.id === catId);

  // 메디컬 표식을 요청사항과 분리 — textarea엔 순수 요청만, 메디컬은 읽기전용 배지로.
  const { request, ...parts } = splitMedical(inquiry.message);
  const { medicalChecked, event } = parts;

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const tourName = cat?.tours.find((t) => t.slug === slug)?.name ?? '';
    // 옵션·클래스는 세부 프로그램이 있을 때만 붙인다(투어 없이 옵션만 남지 않게).
    const product = cat ? buildProduct(cat.title, tourName, tourName ? String(fd.get('extra') || '') : '') : '';
    // 요청사항만 편집하고, 메디컬 표식과 신청한 행사는 그대로 둔다.
    const reqMsg = String(fd.get('message') || '').trim();
    const message = joinMessage({ ...parts, request: reqMsg });
    start(async () => {
      try {
        await updateInquiry(inquiry.id, {
          product,
          date: fd.get('date'),
          time: fd.get('time'),
          people: fd.get('people'),
          name: fd.get('name'),
          email: fd.get('email'),
          contact: fd.get('contact'),
          message
        });
        setOpen(false);
      } catch {
        alert('수정에 실패했습니다.');
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-button border border-line px-2 py-1 text-sm text-muted transition-colors hover:border-brand hover:text-ink"
      >
        수정
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center"
          onClick={() => !pending && setOpen(false)}
        >
          <form
            onSubmit={save}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-hover"
          >
            <h2 className="text-lg font-bold text-ink">예약 수정</h2>
            <p className="mt-1 text-xs text-muted">
              합의된 변경 사항을 반영하세요. 확정 예약을 바꾸면 공개 일정표도 갱신됩니다.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="ei-cat" className={labelCls}>
                  투어 종류
                </label>
                <select
                  id="ei-cat"
                  value={catId}
                  onChange={(e) => {
                    setCatId(e.target.value);
                    setSlug('');
                  }}
                  className={`${inputCls} app-select app-select-light`}
                >
                  <option value="">선택 안 함</option>
                  {ACTIVITIES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ei-tour" className={labelCls}>
                  세부 프로그램
                </label>
                <select
                  id="ei-tour"
                  value={slug}
                  disabled={!cat}
                  onChange={(e) => setSlug(e.target.value)}
                  className={`${inputCls} app-select app-select-light disabled:opacity-50`}
                >
                  <option value="">{cat ? '선택 안 함' : '먼저 투어 종류 선택'}</option>
                  {cat?.tours.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ei-extra" className={labelCls}>
                  옵션 · 클래스
                </label>
                {/* 손님이 고른 옵션(예: 프라이빗)·낚시 클래스 — 상품명 끝에 그대로 붙어 저장된다 */}
                <input
                  id="ei-extra"
                  name="extra"
                  type="text"
                  defaultValue={init.extra}
                  list="ei-extra-suggestions"
                  maxLength={30}
                  disabled={!slug}
                  placeholder={slug ? '없으면 비워 두세요' : '먼저 세부 프로그램 선택'}
                  className={`${inputCls} disabled:opacity-50`}
                />
                <datalist id="ei-extra-suggestions">
                  {EXTRA_SUGGESTIONS.map((x) => (
                    <option key={x} value={x} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ei-date" className={labelCls}>
                    날짜
                  </label>
                  <input
                    id="ei-date"
                    name="date"
                    type="date"
                    defaultValue={/^\d{4}-\d{2}-\d{2}/.test(inquiry.date ?? '') ? inquiry.date!.slice(0, 10) : ''}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="ei-time" className={labelCls}>
                    희망 시간대
                  </label>
                  {/* 투어별 시간대가 자유 텍스트라 고정 선택 대신 자유 입력(제안 목록 제공).
                      maxLength는 NewInquirySchema time 상한(40)과 일치 — 초과 시 수정 요청이 검증에 걸린다 */}
                  <input
                    id="ei-time"
                    name="time"
                    type="text"
                    defaultValue={inquiry.time ?? ''}
                    list="ei-time-suggestions"
                    maxLength={40}
                    placeholder="예: 08:00, 개별 문의"
                    className={inputCls}
                  />
                  <datalist id="ei-time-suggestions">
                    {TIME_SUGGESTIONS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label htmlFor="ei-people" className={labelCls}>
                  인원
                </label>
                <input
                  id="ei-people"
                  name="people"
                  type="number"
                  min={1}
                  defaultValue={inquiry.people ?? ''}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ei-name" className={labelCls}>
                    이름 *
                  </label>
                  <input
                    id="ei-name"
                    name="name"
                    type="text"
                    required
                    defaultValue={inquiry.name}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="ei-email" className={labelCls}>
                    이메일
                  </label>
                  <input
                    id="ei-email"
                    name="email"
                    type="email"
                    defaultValue={inquiry.email ?? ''}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="ei-contact" className={labelCls}>
                    연락처 *
                  </label>
                  <input
                    id="ei-contact"
                    name="contact"
                    type="text"
                    required
                    defaultValue={inquiry.contact}
                    className={inputCls}
                  />
                </div>
              </div>

              {/* 메디컬 체크 — 요청사항과 분리한 읽기전용 표시(저장 시 보존). */}
              <div>
                <span className={labelCls}>메디컬 체크</span>
                <div className="mt-1">
                  {medicalChecked ? (
                    <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                      완료 · 전 항목 확인 (수정해도 유지됩니다)
                    </span>
                  ) : (
                    <span className="text-sm text-muted">해당 없음</span>
                  )}
                </div>
              </div>

              {event && (
                <div>
                  <span className={labelCls}>신청한 행사</span>
                  <p className="mt-1 text-sm font-semibold text-ink">{event} (수정해도 유지됩니다)</p>
                </div>
              )}

              <div>
                <label htmlFor="ei-message" className={labelCls}>
                  요청사항
                </label>
                <textarea
                  id="ei-message"
                  name="message"
                  rows={2}
                  defaultValue={request}
                  placeholder="고객 요청사항"
                  className={`${inputCls} !rounded-card`}
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="rounded-button border border-line px-4 py-2 text-sm text-muted hover:text-ink disabled:opacity-50"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-button bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {pending ? '저장 중…' : '저장'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
