import { getGallery, type GalleryItem } from '@/lib/content';
import { getSiteContentMap, CONTENT_KEYS } from '@/lib/site-content';
import { HERO_DEFAULTS, ACTIVITIES, ASSURANCES } from '@/components/ocean-home-data';
import {
  HOME_CONTENT_KEYS,
  parseHomeTestimonials,
  parseHomeAssurances,
  parseHomeTourCopy,
  type AssuranceItem,
  type TestimonialItem,
  type TourCardCopy
} from '@/lib/home-content';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import AdminShell from '@/components/admin/AdminShell';
import HeroForm from '@/components/admin/HeroForm';
import GalleryForm from '@/components/admin/GalleryForm';
import TourImagesForm from '@/components/admin/TourImagesForm';
import TestimonialsForm from '@/components/admin/TestimonialsForm';
import AssurancesForm from '@/components/admin/AssurancesForm';
import TourCopyForm from '@/components/admin/TourCopyForm';
import Part from '@/components/admin/Part';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
// 갤러리·홈 문구 저장 시 EN/JA 자동 번역 — 번역 대기 시간 확보
export const maxDuration = 60;

export default async function AdminContentPage() {
  const enabled = isSupabaseEnabled();
  const overrides = enabled ? await getSiteContentMap() : {};
  // Hero 폼 기본값 — 저장된 오버라이드가 있으면 그 값, 없으면 현재 표시되는 기본 문구.
  const heroOv = (overrides[CONTENT_KEYS.hero] ?? {}) as {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    mediaUrl?: string;
    mediaType?: string;
    badge1?: string;
    badge2?: string;
    badge3?: string;
    ctaReserve?: string;
    ctaExplore?: string;
    hideEyebrow?: boolean;
    hideSubtitle?: boolean;
    hideBadges?: boolean;
  };
  const hero = {
    eyebrow: heroOv.eyebrow?.trim() || HERO_DEFAULTS.eyebrow,
    title: heroOv.title?.trim() || HERO_DEFAULTS.title,
    subtitle: heroOv.subtitle?.trim() || HERO_DEFAULTS.subtitle,
    mediaUrl: heroOv.mediaUrl,
    mediaType: heroOv.mediaType,
    badge1: heroOv.badge1,
    badge2: heroOv.badge2,
    badge3: heroOv.badge3,
    ctaReserve: heroOv.ctaReserve,
    ctaExplore: heroOv.ctaExplore,
    hideEyebrow: heroOv.hideEyebrow,
    hideSubtitle: heroOv.hideSubtitle,
    hideBadges: heroOv.hideBadges
  };
  const galleryOverrideItems = overrides[CONTENT_KEYS.gallery]?.items;
  const galleryDefaults: GalleryItem[] = Array.isArray(galleryOverrideItems)
    ? (galleryOverrideItems as GalleryItem[])
    : getGallery();
  const tourImages = (overrides[CONTENT_KEYS.homeTours]?.images as Record<string, string>) ?? {};

  // 투어 카드 텍스트 — 저장값 우선, 없으면 현재 한국어(코드 상수) 기본값으로 프리필.
  const tourCopyOv = parseHomeTourCopy(overrides[HOME_CONTENT_KEYS.tourCopy]);
  const tourCats = ACTIVITIES.map((a) => ({ id: a.id, label: a.title }));
  const tourCopyDefaults: Record<string, TourCardCopy> = {};
  for (const a of ACTIVITIES) {
    const ov = tourCopyOv.cards[a.id];
    tourCopyDefaults[a.id] = {
      title: ov?.title?.trim() || a.title,
      tagline: ov?.tagline?.trim() || a.tagline,
      desc: ov?.desc?.trim() || a.desc
    };
  }

  // 신뢰 — 4개 카드, 저장값 우선·없으면 코드 기본값.
  const assuranceOv = parseHomeAssurances(overrides[HOME_CONTENT_KEYS.assurances]);
  const assuranceDefaults: AssuranceItem[] = ASSURANCES.map((x, i) => ({
    title: assuranceOv.items[i]?.title?.trim() || x.title,
    desc: assuranceOv.items[i]?.desc?.trim() || x.desc
  }));

  // 후기 — 저장한 실제 후기만(샘플을 미리 채워 두면 그대로 저장돼 가짜 후기가 노출될 수 있어 비워 둔다).
  const testimonialOv = parseHomeTestimonials(overrides[HOME_CONTENT_KEYS.testimonials]);
  const testimonialDefaults: TestimonialItem[] = testimonialOv.items;

  return (
    <AdminShell title="홈">
      <div className="max-w-[980px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="note max-w-[34em]">글 한 줄이나 사진 한 장은 손님 화면에서 눌러 고치는 편이 빨라요. 더하고 빼고 차례를 바꾸는 일은 여기서 해요.</p>
          <Link href="/admin/screen" className="act2">
            눌러서 고치기
          </Link>
        </div>

        <div className="parts">
          <Part id="hero" title="첫 화면" desc="바다 영상, 제목, 소개, 단추, 강조 글">
            <HeroForm defaults={hero} disabled={!enabled} />
          </Part>
          <Part id="tour-photos" title="투어 사진" desc="홈에서 투어마다 보이는 사진">
            <TourImagesForm defaults={tourImages} disabled={!enabled} />
          </Part>
          <Part id="tour-copy" title="투어 소개 글" desc="홈의 투어 이름과 한마디, 설명">
            <TourCopyForm
              categories={tourCats}
              defaults={tourCopyDefaults}
              defaultTitle={tourCopyOv.sectionTitle}
              defaultIntro={tourCopyOv.sectionIntro}
              disabled={!enabled}
            />
          </Part>
          <Part id="assurance" title="안심하고 맡기세요" desc="네 가지 약속의 제목과 설명">
            <AssurancesForm defaults={assuranceDefaults} defaultTitle={assuranceOv.sectionTitle} disabled={!enabled} />
          </Part>
          <Part id="gallery" title="갤러리" desc="사진 더하기, 빼기, 차례 바꾸기">
            <GalleryForm defaults={galleryDefaults} disabled={!enabled} />
          </Part>
          <Part id="reviews" title="후기" desc="구글 후기를 불러오지 못할 때 대신 보일 글">
            <p className="note mb-5">
              평소에는 구글 지도의 후기가 저절로 보여요. 여기 적은 글은 그 후기를 불러오지 못할 때만 한국어 홈에 보여요. 허락받은 실제 손님의 글만
              적어 주세요. 지어낸 후기는 광고법에 걸릴 수 있어요. 비워 두면 그때는 후기 자리를 숨겨요.
            </p>
            <TestimonialsForm defaults={testimonialDefaults} defaultTitle={testimonialOv.sectionTitle} disabled={!enabled} />
          </Part>
        </div>
        <p className="note mt-6">저장하면 영어와 일본어도 함께 번역돼요(후기는 한국어 홈에만 보여서 번역하지 않아요). 따로 적혀 있지 않으면 비운 칸에는 처음 글과 사진이 보여요.</p>
      </div>
    </AdminShell>
  );
}
