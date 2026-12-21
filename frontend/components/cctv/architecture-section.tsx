import type { LucideIcon } from "lucide-react";
import { ChevronRight, Folder, Hammer, Layers, ListChecks, Workflow } from "lucide-react";
import {
  DownArrow,
  SectionTitle,
  borderClass,
  boxClass,
  darkPanelClass,
  mutedClass,
} from "@/components/cctv/cctv-ui";

const BACKEND_TREE: { folder: string; files: string[] }[] = [
  { folder: "builder/", files: ["allocation_builder.py"] },
  {
    folder: "strategy/",
    files: [
      "allocation_strategy.py",
      "equal_strategy.py",
      "proportional_strategy.py",
      "weighted_strategy.py",
      "greedy_strategy.py",
      "integer_programming_strategy.py",
    ],
  },
  {
    folder: "handler/",
    files: [
      "allocation_handler.py",
      "budget_handler.py",
      "constraint_handler.py",
      "fairness_handler.py",
    ],
  },
  { folder: "model/", files: ["seoul_model.py", "allocation_request.py", "allocation_result.py"] },
  { folder: "service/", files: ["analysis_service.py", "allocation_service.py", "seoul_service.py"] },
  { folder: "controller/", files: ["seoul_controller.py"] },
];

const FACADE_STEPS: { icon: LucideIcon; title: string; subtitle: string; detail: string }[] = [
  {
    icon: Hammer,
    title: "Builder",
    subtitle: "배분 조건 구성",
    detail: "05의 지역 수요 점수와 총 1,000대, 구별 10~150대 조건을 묶습니다.",
  },
  {
    icon: Workflow,
    title: "Strategy",
    subtitle: "배분 알고리즘 실행",
    detail: "균등 배분이나 인구 비례 배분 등 선택한 방식으로 구별 대수를 계산합니다.",
  },
  {
    icon: ListChecks,
    title: "Handler",
    subtitle: "제약조건 검증",
    detail: "배분안이 예산과 자치구별 제한, 형평성 기준을 충족하는지 확인합니다.",
  },
];

const ADAPTER_TREE = `backend/spokes/seoul/
├── adapter/
│   ├── geocoding_adapter.py
│   └── google_maps_adapter.py
└── service/
    ├── extract_service.py
    ├── preprocessing_service.py
    ├── geocoding_service.py
    ├── aggregation_service.py
    └── visualization_service.py`;

// 06 프로젝트 아키텍처
export function ArchitectureSection() {
  return (
    <section aria-labelledby="cctv-architecture">
      <SectionTitle id="cctv-architecture">06 프로젝트 아키텍처</SectionTitle>
      <div className="grid grid-cols-2 gap-4 max-[760px]:grid-cols-1">
        <div className={boxClass}>
          <h3 className="flex items-center gap-2 text-[14px] font-bold">
            <Folder aria-hidden="true" className="size-4" />
            백엔드 폴더 설계안
          </h3>
          <p className="mt-4 font-mono text-[13px] font-bold">backend/spokes/seoul/</p>
          <ul className="mt-2 ml-2 border-l pl-3 font-mono text-[12px] leading-[1.7]">
            {BACKEND_TREE.map((node) => (
              <li className="mb-1.5" key={node.folder}>
                {/* 폴더 이름을 누르면 안의 파일 목록이 펼쳐지거나 접힌다. 처음에는 모두 펼쳐 둔다. */}
                <details className="group" open>
                  <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded font-bold select-none hover:opacity-70 focus-visible:outline-2 focus-visible:outline-[#0b5cab] [&::-webkit-details-marker]:hidden">
                    <ChevronRight
                      aria-hidden="true"
                      className="size-3.5 transition-transform duration-150 group-open:rotate-90"
                    />
                    {node.folder}
                  </summary>
                  <ul className="ml-[18px] text-muted-foreground">
                    {node.files.map((file) => (
                      <li key={file}>{file}</li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </div>

        <div className={boxClass}>
          <h3 className="flex items-center gap-2 text-[14px] font-bold">
            <Layers aria-hidden="true" className="size-4" />
            호출 흐름
          </h3>
          <div className="mt-4 rounded-xl bg-[#ececee] py-2.5 text-center text-[14px] font-bold dark:bg-[#2a2d40]">
            Next.js
          </div>
          <DownArrow />
          <div className={`rounded-xl border py-2.5 text-center ${borderClass}`}>
            <p className="text-[14px] font-bold">SeoulController</p>
            <p className={mutedClass}>API 요청 및 응답</p>
          </div>
          <DownArrow />
          <div className="rounded-xl bg-[#e3ebe8] px-3 py-3 text-center dark:bg-[#23392c]">
            <p className="text-[14px] font-bold text-[#1f6f5c] dark:text-[#7fd1b9]">
              SeoulService · Facade
            </p>
            <p className={mutedClass}>하나의 요청을 받아 조건 구성부터 결과 검증까지 조율합니다.</p>
          </div>
          <ul className="mt-2 ml-5 flex flex-col gap-2 border-l pl-3">
            {FACADE_STEPS.map((step) => (
              <li className={`rounded-xl border bg-card px-3 py-2 ${borderClass}`} key={step.title}>
                <p className="flex items-center gap-1.5 text-[13px]">
                  <step.icon aria-hidden="true" className="size-3.5" />
                  <span className="font-bold">{step.title}</span>
                  <span>{step.subtitle}</span>
                </p>
                <p className={`mt-0.5 ${mutedClass}`}>{step.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={`mt-4 ${boxClass}`}>
        <h3 className="text-[14px] font-bold">03 선택 실습을 연결할 때 · Adapter</h3>
        <div className="mt-3 grid grid-cols-2 items-start gap-4 max-[760px]:grid-cols-1">
          <pre className={`overflow-x-auto font-mono text-[12px] leading-[1.7] ${darkPanelClass}`}>
            {ADAPTER_TREE}
          </pre>
          <p className={`leading-[1.7] ${mutedClass}`}>
            경찰서 이름으로 위치를 조회할 때만 이 파일들을 추가합니다. GeocodingService는
            GeocodingAdapter에 조회를 요청하고, GoogleMapsAdapter는 결과를 주소·위도·경도로 정리합니다.
            카카오맵이나 네이버 지도로 바꿀 때도 어댑터만 교체하면 집계와 배분 로직을 유지할 수
            있습니다.
          </p>
        </div>
      </div>
    </section>
  );
}
