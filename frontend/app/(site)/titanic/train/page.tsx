import { Card } from "@/components/ui/card";
import { PageContainer } from "@/components/site/page-container";
import { TitanicSummaryBanner } from "@/components/titanic/titanic-summary";

// 학습 데이터 페이지 (/titanic/train). 요약 배너와 피처 엔지니어링(데이터 진단 및 전처리) 표를 보여 준다.
export default function TitanicPassengersPage() {
  return (
    <PageContainer className="gap-6">
      <Card
        aria-labelledby="titanic-title"
        className="gap-0 overflow-visible rounded-[20px] border border-[#e2e2e2] p-8 text-[16px] text-[#2b2b2b] shadow-[0_2px_10px_rgb(0_0_0/4%)] ring-0 dark:border-[#353850] dark:text-foreground max-[760px]:p-5"
        role="region"
      >
        <TitanicSummaryBanner />
      </Card>
    </PageContainer>
  );
}
