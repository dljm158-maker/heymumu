import type { LucideIcon } from "lucide-react";
import { Cctv, ShieldAlert, UsersRound } from "lucide-react";
import {
  DownArrow,
  SectionTitle,
  SubTitle,
  borderClass,
  codeClass,
  mutedClass,
  showValue,
} from "@/components/cctv/cctv-ui";

const SOURCES: { icon: LucideIcon; name: string; label: string }[] = [
  { icon: ShieldAlert, name: "Crime", label: "범죄 현황" },
  { icon: Cctv, name: "CCTV", label: "설치 현황" },
  { icon: UsersRound, name: "Population", label: "등록인구" },
];

const ANALYSIS_ITEMS = ["범죄 발생률", "범죄 검거율", "인구 대비 CCTV 비율", "CCTV와 범죄의 상관관계"];

// 데이터 파일을 읽은 뒤 채울 프로파일링 값. 값이 null이면 빈칸(—)으로 보인다.
type DataProfile = {
  period: string | null;
  size: string | null;
  row_key: string | null;
  main_values: string | null;
  missing_values: string | null;
  duplicate_rows: string | null;
  note: string | null;
  seoul_total: string | null;
};

const EMPTY_PROFILE: DataProfile = {
  period: null,
  size: null,
  row_key: null,
  main_values: null,
  missing_values: null,
  duplicate_rows: null,
  note: null,
  seoul_total: null,
};

const PROFILE_ROWS: { key: Exclude<keyof DataProfile, "note" | "seoul_total">; label: string }[] = [
  { key: "period", label: "기간" },
  { key: "size", label: "크기" },
  { key: "row_key", label: "행 구분 기준" },
  { key: "main_values", label: "주요 수치" },
  { key: "missing_values", label: "결측값" },
  { key: "duplicate_rows", label: "중복 행" },
];

const PROFILES: { icon: LucideIcon; title: string; profile: DataProfile }[] = [
  { icon: ShieldAlert, title: "Crime · 범죄 현황", profile: EMPTY_PROFILE },
  { icon: Cctv, title: "CCTV · 설치 현황", profile: EMPTY_PROFILE },
  { icon: UsersRound, title: "Population · 등록인구", profile: EMPTY_PROFILE },
];

// 02 데이터 탐색
export function ExploreSection() {
  return (
    <section aria-labelledby="cctv-explore">
      <SectionTitle id="cctv-explore">02 데이터 탐색</SectionTitle>
      <h3 className="mb-3 text-[16px] font-[750]">최종 프로젝트 데이터 분석 구조</h3>

      <div className={`rounded-2xl border bg-[#fafafa] p-4 dark:bg-[#1e2030] ${borderClass}`}>
        <div className="grid grid-cols-3 gap-3 max-[480px]:grid-cols-1">
          {SOURCES.map((source) => (
            <div
              className="rounded-xl bg-[#eaf1fd] px-3 py-4 text-center dark:bg-[#2a3350]"
              key={source.name}
            >
              <source.icon aria-hidden="true" className="mx-auto size-5 text-[#3b6fd8]" />
              <p className="mt-2 text-[14px] font-bold">{source.name}</p>
              <p className={mutedClass}>{source.label}</p>
            </div>
          ))}
        </div>
        <DownArrow />
        <div className="text-center">
          <p className="text-[14px] font-bold">Data Preprocessing</p>
          <p className={mutedClass}>컬럼 정리 · 자치구 이름 통일 · 결측치 처리</p>
        </div>
        <DownArrow />
        <div className="rounded-xl bg-[#ececee] px-3 py-4 text-center dark:bg-[#2a2d40]">
          <p className="text-[14px] font-bold">Data Merge</p>
          <p className={mutedClass}>자치구를 공통 기준으로 병합</p>
          <code className={`mt-2 inline-block bg-white dark:bg-[#1e2030] ${codeClass}`}>
            {`pd.merge(crime, cctv, on="district").merge(population, on="district")`}
          </code>
        </div>
        <DownArrow />
        <div className="rounded-xl bg-[#e6f4ea] px-3 py-4 text-center dark:bg-[#23392c]">
          <p className="text-[14px] font-bold">서울시 범죄 데이터 분석</p>
          <p className={mutedClass}>25개 자치구 통합 데이터</p>
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2.5 max-[480px]:grid-cols-1">
          {ANALYSIS_ITEMS.map((item) => (
            <li
              className={`rounded-full border bg-card py-2 text-center text-[13px] ${borderClass}`}
              key={item}
            >
              {item}
            </li>
          ))}
        </ul>
      </div>

      <p className={`mt-4 leading-[1.6] ${mutedClass}`}>
        같은 연도의 자료를 고른 뒤 자치구 이름을 맞추고 각 자료를 자치구당 한 행으로 정리합니다.
        자치구명(district)으로 병합한 뒤 25개 구가 한 번씩 나오는지 확인하세요.
      </p>
      <p className={`mt-2 leading-[1.6] ${mutedClass}`}>
        <strong className="text-foreground">해석할 때 주의하세요.</strong> 공식 범죄 통계는 경찰관서
        주소지를 기준으로 자치구를 분류하므로 실제 사건 발생지와 다를 수 있습니다. CCTV 설치 대수와
        범죄 발생률 사이에 상관관계가 있어도 인과관계를 단정할 수 없습니다.
      </p>

      <SubTitle className="border-t pt-6">데이터별 프로파일링</SubTitle>
      <p className={`mb-3 ${mutedClass}`}>
        범죄 자료는 2021년까지 있어 세 파일의 공통 기간 중 가장 최근인 2021년을 사용합니다. 지역 열에
        자치구가 있으면 04로, 경찰서 이름만 있다면 03으로 이동하세요.
      </p>
      <div className="grid grid-cols-3 gap-3 max-[760px]:grid-cols-1">
        {PROFILES.map(({ icon: Icon, title, profile }) => (
          <article className={`flex flex-col rounded-2xl border bg-card p-4 ${borderClass}`} key={title}>
            <h4 className="flex items-center gap-1.5 text-[14px] font-bold">
              <Icon aria-hidden="true" className="size-4" />
              {title}
            </h4>
            <dl className="mt-2 text-[13px]">
              {PROFILE_ROWS.map((row) => (
                <div
                  className={`flex justify-between gap-3 border-b py-2 last:border-b-0 ${borderClass}`}
                  key={row.key}
                >
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="text-right">{showValue(profile[row.key])}</dd>
                </div>
              ))}
            </dl>
            <p className={`mt-2 min-h-[40px] leading-[1.6] ${mutedClass}`}>{profile.note ?? ""}</p>
            <div className="mt-auto rounded-xl bg-[#ececee] px-3 py-2.5 dark:bg-[#2a2d40]">
              <p className="text-[11px] text-muted-foreground">2021년 서울시 합계</p>
              <p className="text-[13px] font-bold">{showValue(profile.seoul_total)}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
