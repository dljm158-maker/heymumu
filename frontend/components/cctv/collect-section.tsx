import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bell, ChartNoAxesCombined, HandHeart, HardHat } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SectionTitle, borderClass, codeClass, mutedClass } from "@/components/cctv/cctv-ui";

type DataSource = {
  icon: LucideIcon;
  category: string;
  title: string;
  description: string;
  tags: string[];
  href: string;
};

const DATA_SOURCES: DataSource[] = [
  {
    icon: HardHat,
    category: "안전",
    title: "서울시 5대 범죄 발생현황 통계",
    description:
      "서울시 자치구별로 살인·강도·강간·절도·폭력의 발생 건수와 검거 건수를 연도별로 비교할 수 있습니다.",
    tags: ["5대 범죄", "발생·검거", "연도별"],
    href: "https://data.seoul.go.kr/dataList/OA-759/S/1/datasetView.do",
  },
  {
    icon: ChartNoAxesCombined,
    category: "일반행정",
    title: "서울시 자치구별 CCTV 설치현황",
    description:
      "서울시 각 자치구에 범죄 예방과 수사를 위해 설치한 방범용 CCTV 대수를 확인할 수 있습니다.",
    tags: ["방범용 CCTV", "자치구별", "설치 대수"],
    href: "https://data.seoul.go.kr/dataList/OA-2734/F/1/datasetView.do",
  },
  {
    icon: HandHeart,
    category: "인구/가구",
    title: "서울시 주민등록 세대 및 인구 통계",
    description:
      "자치구별 세대 수와 성별 인구를 연도별로 확인하고, 인구 대비 CCTV 설치 대수를 계산해 보세요.",
    tags: ["세대 수", "성별 인구", "자치구별"],
    href: "https://data.seoul.go.kr/dataList/418/S/2/datasetView.do",
  },
];

const DATA_FILES = [
  { data: "범죄", basis: "2021년", fileName: "crime.csv" },
  { data: "CCTV", basis: "2021년 누적", fileName: "cctv.xlsx" },
  { data: "인구", basis: "2021년", fileName: "population.csv" },
];

// 01 데이터 수집
export function CollectSection() {
  return (
    <section aria-labelledby="cctv-collect">
      <SectionTitle id="cctv-collect">01 데이터 수집</SectionTitle>
      <ul className="grid grid-cols-3 gap-4 max-[760px]:grid-cols-1">
        {DATA_SOURCES.map((source) => (
          <li
            className={`flex flex-col overflow-hidden rounded-2xl border ${borderClass}`}
            key={source.title}
          >
            <div className="grid h-[150px] place-items-center bg-[#f5f5f5] dark:bg-[#1e2030]">
              <span className="grid size-[84px] place-items-center rounded-full border border-[#cfcfcf] bg-white dark:border-[#4a4e66] dark:bg-[#2a2d40]">
                <source.icon aria-hidden="true" className="size-9 stroke-[1.6]" />
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5 break-keep">
              <p className="text-center text-[12px]">
                <span className="font-bold">{source.category}</span>
                <span className="text-muted-foreground"> · 서울 데이터 허브</span>
              </p>
              <h3 className="mt-2.5 text-center text-[17px] font-[750]">{source.title}</h3>
              <p className={`mt-2.5 leading-[1.6] ${mutedClass}`}>{source.description}</p>
              <ul aria-label="키워드" className="mt-3 flex flex-wrap gap-1.5">
                {source.tags.map((tag) => (
                  <li
                    className="rounded-md bg-[#f0f0f0] px-2 py-1 text-[11px] dark:bg-[#353850]"
                    key={tag}
                  >
                    {tag}
                  </li>
                ))}
              </ul>
              <a
                className="mt-auto inline-flex items-center gap-1.5 self-start pt-8 text-[13px] font-bold underline underline-offset-4 hover:opacity-70"
                href={source.href}
                rel="noopener noreferrer"
                target="_blank"
              >
                데이터 원문 보기
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </a>
            </div>
          </li>
        ))}
      </ul>

      <section
        aria-labelledby="cctv-notice"
        className={`mt-6 rounded-2xl border bg-[#fafafa] p-5 dark:bg-[#1e2030] ${borderClass}`}
      >
        <h3 className="flex items-center gap-2 text-[15px] font-bold" id="cctv-notice">
          <Bell aria-hidden="true" className="size-4" />
          알림
        </h3>
        <p className="mt-3 text-[14px] font-bold">2021년 자료로 2027년의 가상 배분안을 설계합니다.</p>
        <p className={`mt-1 ${mutedClass}`}>
          세 자료의 공통 기준은 2021년입니다. 당시의 수요가 유지된다고 가정하고 서울 25개 구에 신규
          CCTV 1,000대를 배분해 보세요.
        </p>
        <Table className="mt-3 text-[13px]">
          <TableHeader>
            <TableRow>
              <TableHead>데이터</TableHead>
              <TableHead>적용 기준</TableHead>
              <TableHead>추천 파일명</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {DATA_FILES.map((file) => (
              <TableRow key={file.fileName}>
                <TableCell>{file.data}</TableCell>
                <TableCell>{file.basis}</TableCell>
                <TableCell>
                  <code className={codeClass}>{file.fileName}</code>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </section>
  );
}
