import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  DownArrow,
  SectionTitle,
  SubTitle,
  borderClass,
  mutedClass,
  tableHeadRowClass,
} from "@/components/cctv/cctv-ui";

const DATA_EXAMPLES = [
  { data: "경찰서 명칭", example: "서울종로경찰서" },
  { data: "주소", example: "API 조회 결과" },
  { data: "위도", example: "API 조회 결과" },
  { data: "경도", example: "API 조회 결과" },
  { data: "자치구", example: "종로구" },
];

const TOOLS = [
  { tool: "Google Places API", role: "경찰서 이름으로 주소와 위치 검색" },
  { tool: "Google Geocoding API", role: "주소를 위도·경도로 변환" },
  { tool: "Pandas", role: "경찰서별 자료를 자치구별로 집계" },
  { tool: "Folium", role: "분석 결과를 지도에 시각화" },
];

// highlight는 이 실습에서 새로 하는 단계다.
const FLOW = [
  { step: "Extract", detail: "범죄·CCTV·인구 자료 수집" },
  { step: "Preprocessing", detail: "원본 데이터 전처리" },
  { step: "Geocoding", detail: "Google Maps API로 경찰서 위치 조회", highlight: true },
  { step: "Aggregation", detail: "경찰서별 데이터를 자치구별로 집계", highlight: true },
  { step: "Integration", detail: "자치구명으로 세 자료 병합" },
  { step: "Analysis", detail: "통계 및 상관관계 분석" },
  { step: "Optimization", detail: "2027년 CCTV 최적 배분" },
  { step: "Visualization", detail: "Folium 지도와 분석 결과 출력" },
];

function DocLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="text-foreground underline underline-offset-4 hover:opacity-70"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
}

function TwoColumnTable({
  headers,
  rows,
}: {
  headers: [string, string];
  rows: [string, string][];
}) {
  return (
    <div className={`overflow-hidden rounded-xl border ${borderClass}`}>
      <Table className="text-[13px]">
        <TableHeader>
          <TableRow className={tableHeadRowClass}>
            <TableHead className="pl-3">{headers[0]}</TableHead>
            <TableHead>{headers[1]}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(([first, second]) => (
            <TableRow key={first}>
              <TableCell className="pl-3">{first}</TableCell>
              <TableCell className="text-muted-foreground">{second}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// 03 Geocoding API 실습 (선택)
export function GeocodingSection() {
  return (
    <section aria-labelledby="cctv-geocoding">
      <SectionTitle id="cctv-geocoding">03 Geocoding API 실습 (선택)</SectionTitle>
      <p className={`leading-[1.6] ${mutedClass}`}>
        경찰서별 범죄 자료에 경찰서 이름만 있다면 먼저 주소를 찾고 자치구를 알아냅니다. 주소를 위도와
        경도로 바꾸는 과정을 <strong className="text-foreground">지오코딩(Geocoding)</strong>이라고
        합니다. 이번 자료에는 이미 자치구가 있으므로 위치 조회를 건너뛰고 04에서 전처리를 진행해도
        됩니다.
      </p>

      <SubTitle>1. Google Maps API의 역할</SubTitle>
      <p className={`mb-3 leading-[1.6] ${mutedClass}`}>
        이름만 알 때는{" "}
        <DocLink href="https://developers.google.com/maps/documentation/places/web-service/text-search">
          Places API의 Text Search
        </DocLink>
        로 주소와 좌표를 찾습니다. 주소가 있고 좌표가 필요할 때는{" "}
        <DocLink href="https://developers.google.com/maps/documentation/geocoding/overview">
          Geocoding API
        </DocLink>
        를 사용합니다. 검색 결과에 좌표가 있으면 다시 변환할 필요가 없습니다.
      </p>
      <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
        <TwoColumnTable
          headers={["데이터", "예시"]}
          rows={DATA_EXAMPLES.map((row) => [row.data, row.example])}
        />
        <TwoColumnTable headers={["기술", "역할"]} rows={TOOLS.map((row) => [row.tool, row.role])} />
      </div>

      <SubTitle>2. 경찰서별 자료의 분석 흐름</SubTitle>
      <ol className={`rounded-2xl border bg-[#fafafa] px-4 py-5 dark:bg-[#1e2030] ${borderClass}`}>
        {FLOW.map((item, index) => (
          <li key={item.step}>
            {index > 0 && <DownArrow />}
            <div
              className={cn(
                "grid grid-cols-[minmax(120px,40%)_1fr] gap-3 rounded-full px-4 py-2 text-[13px]",
                item.highlight && "bg-[#e3ebe8] dark:bg-[#23392c]",
              )}
            >
              <span className="font-bold">{item.step}</span>
              <span className="text-muted-foreground">{item.detail}</span>
            </div>
          </li>
        ))}
      </ol>

      <div className={`mt-5 rounded-2xl border bg-card p-5 ${borderClass}`}>
        <h3 className="mb-3 text-[16px] font-[750]">3. 실습 전 확인할 사항</h3>
        <p className={`leading-[1.6] ${mutedClass}`}>
          <strong className="text-foreground">집계 기준</strong> -{" "}
          <DocLink href="https://data.seoul.go.kr/dataList/OA-759/S/1/datasetView.do">
            서울시 5대 범죄 통계
          </DocLink>
          는 경찰관서 주소지 기준으로 자치구를 분류합니다. 경찰서 좌표를 실제 사건 발생 위치로 해석하지
          마세요. 외부 API를 연결하는 방법은 06의 Adapter 설계에서 살펴봅니다.
        </p>
        <p className={`mt-2 leading-[1.6] ${mutedClass}`}>
          <strong className="text-foreground">학생 결제 금지</strong> - 이 화면은 API를 호출하지
          않습니다. 학생은 결제 수단을 등록하지 않고 예시로 학습합니다.
        </p>
        <p className={`mt-2 leading-[1.6] ${mutedClass}`}>
          실제 연동에는 결제 설정이 필요합니다. Google 표준 등급에서 한 달 무료 한도는 Geocoding
          10,000건, Text Search Pro 5,000건입니다. 요청 필드에 따라 요금 등급이 달라지고 한도 초과 시
          비용이 발생하므로 강사는 실습 전에{" "}
          <DocLink href="https://mapsplatform.google.com/pricing/">공식 요금표</DocLink>와 남은
          사용량을 확인하세요.
        </p>
      </div>
    </section>
  );
}
