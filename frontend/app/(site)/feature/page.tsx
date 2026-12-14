import { FileUpload } from "@/components/feature/file-upload";
import { PageContainer, PageContent } from "@/components/site/page-container";

// 피처 작업 페이지 (/feature). 런처의 '피처 작업'에서 들어온다.
export default function FeaturePage() {
  return (
    <PageContainer aria-label="피처 작업">
      <PageContent className="flex max-w-[960px] flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[24px] font-bold">피처 작업</h1>
          <p className="text-[15px] text-muted-foreground">작업할 CSV·엑셀 파일을 올려 주세요. 엑셀은 첫 번째 시트를 보여 줍니다.</p>
        </div>
        <FileUpload />
      </PageContent>
    </PageContainer>
  );
}
