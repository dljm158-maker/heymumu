import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageContainer, PageContent } from "@/components/site/page-container";

const HOME_TABS = ["One", "Two", "Three", "Four"];

export function HomeView() {
  return (
    <PageContainer>
      <PageContent aria-label="메인 콘텐츠">
        <Tabs defaultValue={HOME_TABS[0]}>
          <TabsList
            aria-label="콘텐츠 탭"
            className="h-auto gap-2 p-0 py-4 pl-[18px] group-data-horizontal/tabs:h-auto max-[480px]:pl-0"
            variant="line"
          >
            {HOME_TABS.map((tab) => (
              <TabsTrigger
                className="h-auto flex-none rounded-none border-0 px-3 py-[7px] text-[20px] font-[650] text-[#242424] after:hidden hover:text-[#242424] data-active:text-[#242424] data-active:underline data-active:underline-offset-[6px] dark:text-foreground dark:hover:text-foreground dark:data-active:text-foreground"
                key={tab}
                value={tab}
              >
                {tab}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div
          aria-label="주요 콘텐츠 영역"
          className="min-h-[150px] border-b-2 border-line pt-10 text-[22px]"
        >
          [Full Width Container]
        </div>
      </PageContent>
    </PageContainer>
  );
}
