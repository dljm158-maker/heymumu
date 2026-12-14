import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageContainer } from "@/components/site/page-container";
import { PASSENGER_COLUMNS, PassengerTable } from "@/components/titanic/passenger-table";
import { TitanicSummaryBanner } from "@/components/titanic/titanic-summary";

// 학습 데이터 승객 목록 페이지 (/titanic/train). 표 머리만 두고, 승객 행은 백엔드에서 받아 채울 예정이다.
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

      <Card
        aria-labelledby="passengers-title"
        className="gap-0 overflow-visible rounded-[20px] border border-[#e2e2e2] p-8 text-[16px] text-[#2b2b2b] shadow-[0_2px_10px_rgb(0_0_0/4%)] ring-0 dark:border-[#353850] dark:text-foreground max-[760px]:p-5"
        role="region"
      >
        <header className="flex flex-wrap items-start gap-3.5">
          <svg
            aria-hidden="true"
            className="size-9 flex-none fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]"
            viewBox="0 0 24 24"
          >
            <path d="M3 14h18l-2.5 6h-13z" />
            <path d="M6 14V9h12v5M9 9V5h6v4M12 5V2" />
          </svg>
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-[750]" id="passengers-title">
              학습 데이터 승객 목록
            </h1>
            <p className="mt-1 text-[13px] text-[#777] dark:text-muted-foreground">
              Titanic · Training Data
            </p>
          </div>
          <Link
            className={buttonVariants({
              variant: "outline",
              className: "h-auto flex-none rounded-full px-3.5 py-1.5 text-[13px] font-normal",
            })}
            href="/titanic"
          >
            <ArrowLeft aria-hidden="true" />
            돌아가기
          </Link>
        </header>

        <PassengerTable columns={PASSENGER_COLUMNS} />
      </Card>
    </PageContainer>
  );
}
