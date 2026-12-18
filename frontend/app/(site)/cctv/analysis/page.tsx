import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PageContainer, PageContent } from "@/components/site/page-container";
import { CrimeAnalysisView } from "@/components/cctv/crime-analysis-view";

// /cctv 09번의 상관관계·히트맵 그래프를 눌렀을 때 새 탭에서 크게 보여 주는 페이지
export default async function CctvAnalysisPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  return (
    <PageContainer aria-labelledby="cctv-analysis-title">
      <PageContent className="flex max-w-[1100px] flex-col gap-3">
        <Link
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-11 self-start bg-[#1f1f1f] px-4 text-[14px] text-white hover:bg-[#1f1f1f]/85",
          )}
          href="/cctv#cctv-folium"
        >
          <ArrowLeft aria-hidden="true" />
          CCTV 페이지로 돌아가기
        </Link>
        <CrimeAnalysisView viewId={view ?? ""} />
      </PageContent>
    </PageContainer>
  );
}
