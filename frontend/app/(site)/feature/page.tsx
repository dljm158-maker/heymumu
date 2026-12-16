import { FeatureView } from "@/components/feature/feature-view";
import { PageContainer, PageContent } from "@/components/site/page-container";

// 피처 작업 페이지 (/feature). 런처의 '피처 작업'에서 들어온다.
export default function FeaturePage() {
  return (
    <PageContainer aria-label="피처 작업">
      <PageContent className="flex max-w-[960px] flex-col gap-6">
        <FeatureView />
      </PageContent>
    </PageContainer>
  );
}
