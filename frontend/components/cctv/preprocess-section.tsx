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
  showValue,
  tableHeadRowClass,
} from "@/components/cctv/cctv-ui";

// 데이터 파일로 계산한 뒤 채울 값. null이면 빈칸(—)으로 보인다.
const MERGE_SUMMARY: { label: string; value: string | null }[] = [
  { label: "공통 기준연도", value: "2021년" },
  { label: "병합 결과", value: null },
  { label: "누락된 구", value: null },
  { label: "중복된 구", value: null },
];

const SOURCE_RULES: { data: string; row_count: string | null; region_column: string; rule: string }[] = [
  {
    data: "범죄",
    row_count: null,
    region_column: "시군구",
    rule: "자치구별 5대 범죄 유형을 열로 펼치고 발생·검거 건수를 구분합니다.",
  },
  {
    data: "CCTV",
    row_count: null,
    region_column: "구분",
    rule: "'계'와 하단 주석을 제외하고 2021년 누적 설치 대수만 남깁니다.",
  },
  {
    data: "인구",
    row_count: null,
    region_column: "구분",
    rule: "서울시 합계 '계'를 빼고 자치구별 인구수 25개를 남깁니다.",
  },
];

const MERGE_EXAMPLE: { district: string | null; breakdown: string | null; values: { label: string; value: string | null }[] } = {
  district: null,
  breakdown: null,
  values: [
    { label: "발생", value: null },
    { label: "검거", value: null },
    { label: "CCTV", value: null },
    { label: "인구", value: null },
  ],
};

const INDICATORS: { title: string; formula: string; example: string | null }[] = [
  { title: "CCTV 밀도", formula: "설치 대수 ÷ 인구 × 1,000", example: null },
  { title: "범죄 발생률", formula: "발생 건수 ÷ 인구 × 10,000", example: null },
  { title: "전체 검거율", formula: "검거 건수 합 ÷ 발생 건수 합 × 100", example: null },
  { title: "유형별 발생 지수", formula: "발생 건수 ÷ 해당 유형의 25개 구 최댓값", example: null },
];

// 04 데이터 진단 및 전처리
export function PreprocessSection() {
  return (
    <section aria-labelledby="cctv-preprocess">
      <SectionTitle id="cctv-preprocess">04 데이터 진단 및 전처리</SectionTitle>
      <dl className="grid grid-cols-4 gap-3 max-[760px]:grid-cols-2">
        {MERGE_SUMMARY.map((item) => (
          <div className={boxClass} key={item.label}>
            <dt className={mutedClass}>{item.label}</dt>
            <dd className="mt-1 text-[18px] font-[750]">{showValue(item.value)}</dd>
          </div>
        ))}
      </dl>

      <SubTitle>1. 자료마다 한 행이 뜻하는 범위 맞추기</SubTitle>
      <p className={`mb-3 leading-[1.6] ${mutedClass}`}>
        02의 세 파일에서 공통으로 제공하는 가장 최근 연도인 2021년을 선택합니다. 범죄 자료를 그대로
        병합하면 같은 구의 인구와 CCTV 대수가 반복됩니다. 먼저 자치구당 한 행으로 정리하세요.
      </p>
      <div className={`overflow-hidden rounded-xl border ${borderClass}`}>
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow className={tableHeadRowClass}>
              <TableHead className="pl-3">자료</TableHead>
              <TableHead>대상</TableHead>
              <TableHead>지역 열</TableHead>
              <TableHead>처리 방법</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SOURCE_RULES.map((row) => (
              <TableRow key={row.data}>
                <TableCell className="pl-3">{row.data}</TableCell>
                <TableCell>{showValue(row.row_count)}</TableCell>
                <TableCell>{row.region_column}</TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">{row.rule}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <SubTitle>2. 병합 전에 결측과 중복 확인하기</SubTitle>
      <p className={`mb-3 leading-[1.6] ${mutedClass}`}>
        세 자료의 지역 열을 district로 통일하고 앞뒤 공백을 지웁니다. 숫자에 쉼표가 있으면 제거한 뒤
        숫자형으로 변환합니다. 빈칸은 0인지 구분하고, 같은 구의 범죄 유형이 두 번 나오면 원본을
        확인합니다.
      </p>
      <div className={boxClass}>
        <p className="text-[14px] font-bold">병합 예시 · {showValue(MERGE_EXAMPLE.district)}</p>
        <p className={`mt-1 ${mutedClass}`}>{MERGE_EXAMPLE.breakdown ?? "데이터를 추가하면 표시됩니다."}</p>
        <dl className="mt-3 grid grid-cols-4 gap-3 max-[480px]:grid-cols-2">
          {MERGE_EXAMPLE.values.map((item) => (
            <div key={item.label}>
              <dt className={mutedClass}>{item.label}</dt>
              <dd className="text-[14px] font-bold">{showValue(item.value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <SubTitle>3. 05에서 비교할 지표 만들기</SubTitle>
      <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
        {INDICATORS.map((indicator) => (
          <div className={boxClass} key={indicator.title}>
            <p className="text-[14px] font-bold">{indicator.title}</p>
            <p className="mt-1 text-[13px]">{indicator.formula}</p>
            <p className={`mt-1 ${mutedClass}`}>{showValue(indicator.example)}</p>
          </div>
        ))}
      </div>
      <p className={`mt-3 leading-[1.6] ${mutedClass}`}>
        발생 지수는 범죄 유형별 규모 차이를 줄이기 위한 값입니다. 인구를 반영한 발생률과 구분하세요.
        검거율은 발생 건수가 0이면 계산하지 않고, 100%를 넘더라도 원래 값을 보존합니다.
      </p>
    </section>
  );
}
