import { Code } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DownArrow,
  SectionTitle,
  SubTitle,
  borderClass,
  darkPanelClass,
  mutedClass,
  tableHeadRowClass,
} from "@/components/cctv/cctv-ui";

const PATTERNS = [
  { pattern: "Strategy", target: "CCTV 배분 알고리즘 교체", priority: "필수" },
  { pattern: "Builder", target: "예산, 설치 대수, 가중치, 제약조건 구성", priority: "필수" },
  { pattern: "Chain of Responsibility", target: "배분 조건의 단계별 검증", priority: "추천" },
  { pattern: "Facade", target: "전체 분석 및 최적화 과정 제어", priority: "추천" },
  { pattern: "Template Method", target: "배분 알고리즘의 공통 실행 절차", priority: "추천" },
  { pattern: "Command", target: "배분 시뮬레이션 실행 및 이력 관리", priority: "확장" },
];

const STRATEGIES = ["균등 배분", "가중치 배분", "탐욕 알고리즘", "정수계획법"];

const BUILDER_CODE = `request = (
    AllocationBuilder()
    .set_year(2027)
    .set_total_cctv(1000)
    .set_minimum_per_district(10)
    .set_maximum_per_district(150)
    .set_objective("maximize_demand_coverage")
    .build()
)`;

const BUILDER_CONDITIONS = [
  "CCTV 1,000대를 배분하라.",
  "모든 자치구에 최소 10대씩 배분하라.",
  "특정 자치구에 전체 물량의 15%를 초과해 배분하지 마라.",
  "치안 수요와 지역 간 형평성을 동시에 고려하라.",
];

const stepClass = `rounded-xl border px-3 py-3 text-center ${borderClass}`;

// 07 추천 디자인 패턴
export function PatternSection() {
  return (
    <section aria-labelledby="cctv-pattern">
      <SectionTitle id="cctv-pattern">07 추천 디자인 패턴</SectionTitle>
      <div className={`overflow-hidden rounded-xl border ${borderClass}`}>
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow className={tableHeadRowClass}>
              <TableHead className="pl-3">디자인 패턴</TableHead>
              <TableHead>적용 대상</TableHead>
              <TableHead>우선순위</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {PATTERNS.map((row) => (
              <TableRow key={row.pattern}>
                <TableCell className="pl-3 font-[650]">{row.pattern}</TableCell>
                <TableCell className="text-muted-foreground">{row.target}</TableCell>
                <TableCell>{row.priority}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <SubTitle>디자인 패턴 결합 구조</SubTitle>
      <div className={`rounded-2xl border bg-[#fafafa] p-4 dark:bg-[#1e2030] ${borderClass}`}>
        <div className={`bg-card ${stepClass}`}>
          <p className="text-[14px] font-bold">사용자 질문</p>
          <p className={mutedClass}>&quot;치안 수요에 맞춰 CCTV 1,000대를 어떻게 나눌까?&quot;</p>
        </div>
        <DownArrow />
        <div className={`bg-[#eaf1fd] dark:bg-[#2a3350] ${stepClass}`}>
          <p className="text-[14px] font-bold">Builder</p>
          <p className={mutedClass}>설치 대수 · 예산 · 최소 및 최대 배분량</p>
        </div>
        <DownArrow />
        <div className={`bg-card ${stepClass}`}>
          <p className="text-[14px] font-bold">Facade — SeoulService</p>
          <p className={mutedClass}>전체 의사결정 과정 제어</p>
        </div>
        <DownArrow />
        <div className={`bg-[#eaf1fd] dark:bg-[#2a3350] ${stepClass}`}>
          <p className="text-[14px] font-bold">Strategy</p>
          <p className={mutedClass}>배분 및 최적화 알고리즘 선택</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {STRATEGIES.map((strategy) => (
              <li className="rounded-full bg-card py-1.5 text-[12px]" key={strategy}>
                {strategy}
              </li>
            ))}
          </ul>
        </div>
        <DownArrow />
        <div className={`bg-card ${stepClass}`}>
          <p className="text-[14px] font-bold">Chain of Responsibility</p>
          <p className={mutedClass}>총량 검증 → 지역별 제약 검증 → 형평성 검증</p>
        </div>
        <DownArrow />
        <div className={`bg-[#e6f4ea] dark:bg-[#23392c] ${stepClass}`}>
          <p className="text-[14px] font-bold">최적화 결과</p>
          <p className={mutedClass}>25개 자치구별 신규 CCTV 배분안</p>
        </div>
      </div>

      <SubTitle>Builder 패턴 적용 예시</SubTitle>
      <p className={`mb-3 ${mutedClass}`}>
        이번 실습의 핵심은 Builder입니다. 사용자의 질문을 프로그램이 계산할 수 있는 조건으로 바꿉니다.
      </p>
      <div className={darkPanelClass}>
        <p className="mb-3 flex items-center gap-1.5 text-[12px] font-bold">
          <Code aria-hidden="true" className="size-3.5" />
          Python
        </p>
        <pre className="overflow-x-auto font-mono text-[13px] leading-[1.7]">{BUILDER_CODE}</pre>
      </div>
      <p className={`mt-3 ${mutedClass}`}>사용자는 다음과 같이 배분 조건을 요청할 수 있습니다.</p>
      <ul className={`mt-2 list-disc pl-6 leading-[1.8] ${mutedClass}`}>
        {BUILDER_CONDITIONS.map((condition) => (
          <li key={condition}>{condition}</li>
        ))}
      </ul>
      <p className={`mt-2 ${mutedClass}`}>
        Builder는 여러 조건을 하나의 요청 객체로 묶습니다. 예시에서는 전체 1,000대의 15%인 150대를
        자치구별 상한으로 설정합니다.
      </p>
    </section>
  );
}
