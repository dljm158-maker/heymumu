import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { PageContainer, PageContent } from "@/components/site/page-container";
import type { TocGroup } from "@/components/site/page-toc";
import { ArchitectureSection } from "@/components/cctv/architecture-section";
import { getCctvMapData } from "@/lib/cctv-map-data";
import { CctvDistrictMap } from "@/components/cctv/cctv-district-map";
import { CctvSections } from "@/components/cctv/cctv-sections";
import type { CctvSection } from "@/components/cctv/cctv-sections";
import { borderClass, mutedClass } from "@/components/cctv/cctv-ui";
import { CollectSection } from "@/components/cctv/collect-section";
import { CompareSection } from "@/components/cctv/compare-section";
import { ExploreSection } from "@/components/cctv/explore-section";
import { FoliumSection } from "@/components/cctv/folium-section";
import { GeocodingSection } from "@/components/cctv/geocoding-section";
import { PatternSection } from "@/components/cctv/pattern-section";
import { PreprocessSection } from "@/components/cctv/preprocess-section";
import { StrategySection } from "@/components/cctv/strategy-section";

// 목차 항목 id는 각 구역 제목(h2)의 id와 같다. 항목을 누르면 그 구역만 보인다.
const TOC_GROUPS: TocGroup[] = [
  {
    title: "데이터 준비",
    items: [
      { id: "cctv-collect", label: "데이터 수집", standalone: true },
      { id: "cctv-explore", label: "데이터 탐색", standalone: true },
      { id: "cctv-geocoding", label: "Geocoding API 실습 (선택)", standalone: true },
    ],
  },
  {
    title: "데이터 분석 및 설계",
    items: [
      { id: "cctv-preprocess", label: "데이터 진단 및 전처리", standalone: true },
      { id: "cctv-compare", label: "자치구별 지표 비교", standalone: true },
      { id: "cctv-architecture", label: "프로젝트 아키텍처", standalone: true },
    ],
  },
  {
    title: "최적화 및 시각화",
    items: [
      { id: "cctv-pattern", label: "추천 디자인 패턴", standalone: true },
      { id: "cctv-strategy", label: "Strategy 패턴에 추가할 최적화 알고리즘", standalone: true },
      { id: "cctv-folium", label: "Folium 지도 시각화", standalone: true },
    ],
  },
];

const SECTIONS: CctvSection[] = [
  { id: "cctv-collect", content: <CollectSection /> },
  { id: "cctv-explore", content: <ExploreSection /> },
  { id: "cctv-geocoding", content: <GeocodingSection /> },
  { id: "cctv-preprocess", content: <PreprocessSection /> },
  { id: "cctv-compare", content: <CompareSection /> },
  { id: "cctv-architecture", content: <ArchitectureSection /> },
  { id: "cctv-pattern", content: <PatternSection /> },
  { id: "cctv-strategy", content: <StrategySection /> },
  {
    id: "cctv-folium",
    content: <FoliumSection districtMap={<CctvDistrictMap data={getCctvMapData()} href="/cctv/map" />} />,
  },
];

function CctvHeader() {
  return (
    <header className={`mb-6 flex flex-wrap items-center gap-3.5 border-b pb-5 ${borderClass}`}>
      <Image
        alt=""
        className="h-auto w-14 flex-none mix-blend-multiply dark:mix-blend-screen dark:invert"
        height={144}
        src="/cctv.svg"
        width={144}
      />
      <div className="min-w-[180px] flex-1">
        <h1 className="text-[24px] font-[750]" id="cctv-title">
          내가 서울시장이라면 CCTV 1,000대를 어디에 배분할까?
        </h1>
        <p className={`mt-1 ${mutedClass}`}>Seoul CCTV · Data Analysis Project</p>
      </div>
      <Badge
        className="h-auto flex-none rounded-full px-3.5 py-1.5 text-[12px] font-normal"
        variant="secondary"
      >
        실습 프로젝트 02
      </Badge>
    </header>
  );
}

export function CctvView() {
  return (
    <PageContainer>
      <PageContent className="flex max-w-[960px] flex-col gap-4">
        <Image
          alt="밤의 서울 도심을 내려다보며 CCTV 화면을 지켜보는 경찰관 그림"
          className="block h-[min(42vh,360px)] w-full rounded-[20px] object-cover"
          height={941}
          priority
          src="/cctv-hero.png"
          width={1672}
        />
        <CctvSections groups={TOC_GROUPS} header={<CctvHeader />} sections={SECTIONS} />
      </PageContent>
    </PageContainer>
  );
}
