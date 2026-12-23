import { AdminGuard } from "@/components/admin/admin-guard";
import { FeatureView } from "@/components/feature/feature-view";
import { PageContainer, PageContent } from "@/components/site/page-container";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";

// 피처 작업 페이지 (/feature). 런처의 '피처 작업'에서 들어온다.
// 관리자 전용. 비로그인은 /login, 로그인한 팀원은 역할을 고르는 오피스로 보낸다.
export default function FeaturePage() {
  return (
    <AdminGuard memberHref={ROLE_OFFICE_HREF}>
      <PageContainer aria-label="피처 작업">
        <PageContent className="flex max-w-[960px] flex-col gap-6">
          <FeatureView />
        </PageContent>
      </PageContainer>
    </AdminGuard>
  );
}
