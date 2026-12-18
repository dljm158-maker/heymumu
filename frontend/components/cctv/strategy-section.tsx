import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  SectionTitle,
  SubTitle,
  borderClass,
  boxClass,
  mutedClass,
  tableHeadRowClass,
} from "@/components/cctv/cctv-ui";

const ALGORITHMS = [
  { name: "Equal Allocation", description: "균등 배분", level: "초급" },
  { name: "Proportional Allocation", description: "인구 및 지표 비례 배분", level: "초급" },
  { name: "Weighted Allocation", description: "복합 가중치 배분", level: "초급" },
  { name: "Greedy Algorithm", description: "추정되는 추가 효과가 가장 큰 곳부터 배분", level: "중급" },
  { name: "Integer Programming", description: "정수 단위의 제약조건 기반 최적화", level: "중급" },
  { name: "Genetic Algorithm", description: "복수의 목적을 고려한 탐색", level: "고급" },
];

// 수식의 x_i, f_i(x_i)처럼 아래 첨자가 붙은 변수
function Variable({ name, index = "i" }: { name: string; index?: string }) {
  return (
    <span className="font-serif italic">
      {name}
      <sub className="text-[0.7em]">{index}</sub>
    </span>
  );
}

// 합계 기호(Σ)와 위·아래 범위
function Sum({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <span className="inline-flex flex-col items-center leading-none">
        <span className="text-[11px]">25</span>
        <span className="font-serif text-[30px]">∑</span>
        <span className="font-serif text-[11px] italic">i = 1</span>
      </span>
      {children}
    </span>
  );
}

// 08 Strategy 패턴에 추가할 최적화 알고리즘
export function StrategySection() {
  return (
    <section aria-labelledby="cctv-strategy">
      <SectionTitle id="cctv-strategy">08 Strategy 패턴에 추가할 최적화 알고리즘</SectionTitle>
      <div className={`overflow-hidden rounded-xl border ${borderClass}`}>
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow className={tableHeadRowClass}>
              <TableHead className="pl-3">알고리즘</TableHead>
              <TableHead>설명</TableHead>
              <TableHead>난이도</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ALGORITHMS.map((row) => (
              <TableRow key={row.name}>
                <TableCell className="pl-3 font-[650]">{row.name}</TableCell>
                <TableCell className="text-muted-foreground">{row.description}</TableCell>
                <TableCell>{row.level}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-4 text-[13px] font-bold">
        이번 수업의 핵심 알고리즘으로 정수계획법(Integer Programming)을 추천합니다.
      </p>
      <p className={`mt-1 ${mutedClass}`}>
        CCTV는 한 대씩 설치해야 하고, 전체 1,000대와 자치구별 배분 한도를 동시에 지켜야 하기
        때문입니다.
      </p>

      <SubTitle className="border-t pt-6">수학적 최적화 모델</SubTitle>
      <p className={`mb-3 ${mutedClass}`}>
        서울시 25개 자치구에 추가로 설치할 CCTV 대수를 각각 <Variable index="1" name="x" />,{" "}
        <Variable index="2" name="x" />, …, <Variable index="25" name="x" />로 정의합니다.
      </p>
      <div className={boxClass}>
        <p className="text-[13px] font-bold">제약조건</p>
        <div className="mt-3 flex flex-col items-center gap-3 text-[16px]">
          <p>
            <Sum>
              <Variable name="x" />
            </Sum>{" "}
            = 1000
          </p>
          <p>
            10 ≤ <Variable name="x" /> ≤ 150,&nbsp;&nbsp;&nbsp;
            <Variable name="x" /> ∈ <span className="font-serif">ℤ</span>
          </p>
        </div>
      </div>
      <div className={`mt-3 ${boxClass}`}>
        <p className="text-[13px] font-bold">목적함수</p>
        <p className="mt-3 text-center text-[16px]">
          <span className="mr-3 font-serif">Maximize</span>
          <Sum>
            <span>
              <Variable name="f" />(<Variable name="x" />)
            </span>
          </Sum>
        </p>
        <p className={`mt-3 ${mutedClass}`}>
          실습에서는 <Variable name="f" />(<Variable name="x" />)를 05의 구별 치안 수요 점수에 추가 설치
          대수를 곱한 값으로 둡니다.
        </p>
      </div>
      <p className={`mt-4 leading-[1.6] ${mutedClass}`}>
        이 기준에서는 25개 구에 10대씩 먼저 배분하고 남은 750대를 수요 점수가 높은 구부터 150대
        한도까지 채우면 됩니다. 이 점수는 배분 우선순위를 나타냅니다. 실제 범죄 감소 효과는 별도의
        검증이 필요합니다.
      </p>
    </section>
  );
}
