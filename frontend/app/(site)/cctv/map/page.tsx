import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PageContainer, PageContent } from "@/components/site/page-container";
import { CctvDistrictMap } from "@/components/cctv/cctv-district-map";
import { getCctvMapData } from "@/lib/cctv-map-data";

// /cctv 09번 지도를 눌렀을 때 새 탭에서 크게 보여 주는 페이지
export default function CctvMapPage() {
  return (
    <PageContainer aria-labelledby="cctv-map-title">
      <PageContent className="flex max-w-[1100px] flex-col gap-3">
        {/* 새 탭으로 열려 이전 기록이 없을 수 있으므로 뒤로 가기 대신 09번 지도 위치로 가는 링크를 둔다. */}
        <Link
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-11 self-start bg-[#1f1f1f] px-4 text-[14px] text-white hover:bg-[#1f1f1f]/85",
          )}
          href="/cctv#cctv-folium-map"
        >
          <ArrowLeft aria-hidden="true" />
          CCTV 페이지로 돌아가기
        </Link>
        <h1 className="text-[22px] font-[750]" id="cctv-map-title">
          서울시 자치구별 CCTV 설치 현황 (2025)
        </h1>
        <p className="text-[13px] text-muted-foreground">
          구에 마우스를 올리면 이름과 설치 대수가 보입니다. 실제 배분 결과가 아닙니다.
        </p>
        <div className="rounded-2xl bg-[#1f1f1f] p-3 sm:p-5">
          <CctvDistrictMap data={getCctvMapData()} />
        </div>
      </PageContent>
    </PageContainer>
  );
}
