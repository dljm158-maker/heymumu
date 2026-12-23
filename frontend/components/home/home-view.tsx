import { HomeLoginButton } from "@/components/home/home-login-button";
import { PageContainer, PageContent } from "@/components/site/page-container";

export function HomeView() {
  return (
    <PageContainer>
      <PageContent aria-label="메인 콘텐츠">
        <div className="min-h-[220px] border-b-2 border-line py-10">
          <h1 className="font-brand text-[40px] leading-tight font-bold max-[480px]:text-[32px]">Hey, MUMU</h1>
          <p className="mt-3 text-[20px] max-[480px]:text-[17px]">AI 에이전트와 함께 일하는 공간입니다.</p>
          <HomeLoginButton />
        </div>
      </PageContent>
    </PageContainer>
  );
}
