"use client";

import { useEffect, useState } from "react";
import { Lock, SlidersHorizontal } from "lucide-react";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// ── 백엔드 응답 구조 (backend/spokes/titanic/adapter/inbound/api/v1/schema/titanic_schema.py와 같은 이름) ──
type ScaleOption = { value: string; label: string; group_label: string };
type MethodOption = { value: string; label: string };
type FeatureProfile = {
  feature_name: string;
  korean_name: string;
  data_type: string;
  scale: string;
  missing_count: number;
  missing_rate: number;
  outlier_count: number | null;
  outlier_lower: number | null;
  outlier_upper: number | null;
  method_options: MethodOption[];
  default_method: string;
  recommended: boolean;
  is_target: boolean;
};
type DerivedFeatureProfile = {
  feature_name: string;
  korean_name: string;
  data_type: string;
  scale: string;
  method_options: MethodOption[];
  default_method: string | null;
};
type FeatureCatalog = {
  scale_options: ScaleOption[];
  features: FeatureProfile[];
  derived_features: DerivedFeatureProfile[];
};
type FeatureChoice = { feature_name: string; used: boolean; method: string | null };
type Cell = string | number | null;
type PreprocessResult = {
  row_count: number;
  column_count: number;
  dropped_row_count: number;
  columns: string[];
  missing_counts: number[];
  preview_rows: Cell[][];
};

const FEATURES_API_URL = apiUrl("/titanic/features");
const PREPROCESS_API_URL = apiUrl("/titanic/preprocess");

// ── 응답 모양 검사 ──
type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNumberOrNull(value: unknown): value is number | null {
  return value === null || isNumber(value);
}

function isArrayOf<T>(value: unknown, check: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(check);
}

function isScaleOption(value: unknown): value is ScaleOption {
  return (
    isRecord(value) && isString(value.value) && isString(value.label) && isString(value.group_label)
  );
}

function isMethodOption(value: unknown): value is MethodOption {
  return isRecord(value) && isString(value.value) && isString(value.label);
}

function isFeatureProfile(value: unknown): value is FeatureProfile {
  return (
    isRecord(value) &&
    isString(value.feature_name) &&
    isString(value.korean_name) &&
    isString(value.data_type) &&
    isString(value.scale) &&
    isNumber(value.missing_count) &&
    isNumber(value.missing_rate) &&
    isNumberOrNull(value.outlier_count) &&
    isNumberOrNull(value.outlier_lower) &&
    isNumberOrNull(value.outlier_upper) &&
    isArrayOf(value.method_options, isMethodOption) &&
    isString(value.default_method) &&
    typeof value.recommended === "boolean" &&
    typeof value.is_target === "boolean"
  );
}

function isDerivedFeatureProfile(value: unknown): value is DerivedFeatureProfile {
  return (
    isRecord(value) &&
    isString(value.feature_name) &&
    isString(value.korean_name) &&
    isString(value.data_type) &&
    isString(value.scale) &&
    isArrayOf(value.method_options, isMethodOption) &&
    (value.default_method === null || isString(value.default_method))
  );
}

function isFeatureCatalog(value: unknown): value is FeatureCatalog {
  return (
    isRecord(value) &&
    isArrayOf(value.scale_options, isScaleOption) &&
    isArrayOf(value.features, isFeatureProfile) &&
    isArrayOf(value.derived_features, isDerivedFeatureProfile)
  );
}

function isCell(value: unknown): value is Cell {
  return value === null || isString(value) || isNumber(value);
}

function isCellRow(value: unknown): value is Cell[] {
  return isArrayOf(value, isCell);
}

function isPreprocessResult(value: unknown): value is PreprocessResult {
  return (
    isRecord(value) &&
    isNumber(value.row_count) &&
    isNumber(value.column_count) &&
    isNumber(value.dropped_row_count) &&
    isArrayOf(value.columns, isString) &&
    isArrayOf(value.missing_counts, isNumber) &&
    isArrayOf(value.preview_rows, isCellRow)
  );
}

// ── 화면 표시용 포맷 ──
const mutedTextClass = "text-[#777] dark:text-muted-foreground";
const headClass = "h-11 px-3 text-[13px] font-bold";
const cellClass = "px-3 py-2.5 align-middle";
const methodSelectClass =
  "w-full min-w-[170px] [&_select]:h-8 [&_select]:rounded-lg [&_select]:bg-white [&_select]:text-[13px] dark:[&_select]:bg-[#15161f]";

function formatCell(value: Cell): string {
  return value === null ? "—" : String(value);
}

function ScaleCell({ scale, scaleOptions }: { scale: string; scaleOptions: ScaleOption[] }) {
  const option = scaleOptions.find((item) => item.value === scale);
  if (!option) return <>{scale}</>;
  return (
    <>
      <span className="font-[650]">{option.label}</span>{" "}
      <span className={`text-[11px] ${mutedTextClass}`}>{option.group_label}</span>
    </>
  );
}

function MethodCell({
  label,
  options,
  value,
  disabled,
  placeholder,
  onChange,
}: {
  label: string;
  options: MethodOption[];
  value: string | null;
  disabled: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  // 선택지가 하나면 사람이 고를 일이 없으므로 글자로만 보여 준다.
  if (options.length === 1) return <span className="font-[650]">{options[0].label}</span>;
  return (
    <NativeSelect
      aria-label={`${label} 처리 방법`}
      className={methodSelectClass}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      value={value ?? ""}
    >
      {placeholder && (
        <NativeSelectOption disabled value="">
          {placeholder}
        </NativeSelectOption>
      )}
      {options.map((option) => (
        <NativeSelectOption key={option.value} value={option.value}>
          {option.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

// 02 데이터 진단 및 전처리: 피처 사용 여부·처리 방법을 고르고, 파생 피처를 더해 전처리를 적용한다.
// onApplied: 전처리 적용이 성공했을 때 부르는 함수 (피처 작업 페이지에서 업로드 파일 미리보기를 펼칠 때 쓴다)
export function FeatureTable({ onApplied }: { onApplied?: () => void } = {}) {
  const [catalog, setCatalog] = useState<FeatureCatalog | null>(null);
  const [loadError, setLoadError] = useState("");
  const [usedFeatures, setUsedFeatures] = useState<Record<string, boolean>>({});
  const [methods, setMethods] = useState<Record<string, string>>({});
  const [scales, setScales] = useState<Record<string, string>>({});
  const [usedDerived, setUsedDerived] = useState<Record<string, boolean>>({});
  const [derivedMethods, setDerivedMethods] = useState<Record<string, string | null>>({});
  const [hideExcluded, setHideExcluded] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [result, setResult] = useState<PreprocessResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(FEATURES_API_URL, { method: "GET", signal: controller.signal })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || !isFeatureCatalog(body)) {
          setLoadError(`피처 정보를 백엔드에서 불러오지 못했습니다. (HTTP ${response.status})`);
          return;
        }
        setCatalog(body);
        setUsedFeatures(Object.fromEntries(body.features.map((item) => [item.feature_name, true])));
        setMethods(
          Object.fromEntries(body.features.map((item) => [item.feature_name, item.default_method])),
        );
        setScales(Object.fromEntries(body.features.map((item) => [item.feature_name, item.scale])));
        setUsedDerived(
          Object.fromEntries(body.derived_features.map((item) => [item.feature_name, false])),
        );
        setDerivedMethods(
          Object.fromEntries(
            body.derived_features.map((item) => [item.feature_name, item.default_method]),
          ),
        );
        setLoadError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError("백엔드에 연결할 수 없어 피처 정보를 불러오지 못했습니다.");
      });
    return () => controller.abort();
  }, []);

  if (loadError) {
    return (
      <p className="mt-2 text-[13px] font-[650]" role="alert">
        {loadError}
      </p>
    );
  }
  if (!catalog) {
    return <p className={`mt-2 text-[13px] ${mutedTextClass}`}>피처 정보를 불러오는 중...</p>;
  }

  const inputFeatures = catalog.features.filter((item) => !item.is_target);
  const selectedCount = inputFeatures.filter((item) => usedFeatures[item.feature_name]).length;
  const excludedCount = inputFeatures.length - selectedCount;
  const targetCount = catalog.features.length - inputFeatures.length;
  const derivedSelectedCount = catalog.derived_features.filter(
    (item) => usedDerived[item.feature_name],
  ).length;

  // 체크·방법이 바뀌면 이전 결과는 맞지 않으므로 지운다.
  function clearResult() {
    setResult(null);
    setApplyError("");
  }

  function selectAll() {
    setUsedFeatures(Object.fromEntries(inputFeatures.map((item) => [item.feature_name, true])));
    clearResult();
  }

  function selectRecommended() {
    setUsedFeatures(
      Object.fromEntries(inputFeatures.map((item) => [item.feature_name, item.recommended])),
    );
    clearResult();
  }

  async function handleApply() {
    if (!catalog) return;
    const missingMethod = catalog.derived_features.find(
      (item) => usedDerived[item.feature_name] && !derivedMethods[item.feature_name],
    );
    if (missingMethod) {
      setApplyError(`파생 피처 '${missingMethod.korean_name}'의 처리 방법을 선택해 주세요.`);
      return;
    }

    const features: FeatureChoice[] = catalog.features.map((item) => ({
      feature_name: item.feature_name,
      used: item.is_target || Boolean(usedFeatures[item.feature_name]),
      method: methods[item.feature_name] ?? item.default_method,
    }));
    const derivedFeatures: FeatureChoice[] = catalog.derived_features.map((item) => ({
      feature_name: item.feature_name,
      used: Boolean(usedDerived[item.feature_name]),
      method: derivedMethods[item.feature_name] ?? null,
    }));

    setIsApplying(true);
    setApplyError("");
    try {
      const response = await fetch(PREPROCESS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features, derived_features: derivedFeatures }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !isPreprocessResult(body)) {
        setResult(null);
        setApplyError(
          hasErrorDetail(body)
            ? body.detail
            : `전처리를 적용하지 못했습니다. (HTTP ${response.status})`,
        );
        return;
      }
      setResult(body);
      onApplied?.();
    } catch {
      setResult(null);
      setApplyError("백엔드에 연결할 수 없어 전처리를 적용하지 못했습니다.");
    } finally {
      setIsApplying(false);
    }
  }

  return (
    <section aria-labelledby="preprocess-title" className="mt-2 border-t border-[#e2e2e2] pt-7 dark:border-[#353850]">
      <h2 className="scroll-mt-[142px] text-[20px] font-[750]" id="preprocess-title">
        02 데이터 진단 및 전처리
      </h2>
      <p className={`mt-1.5 text-[13px] leading-relaxed ${mutedTextClass}`}>
        검색 조건과 관계없이 train.csv 전체를 사용합니다. 나이와 운임은 결측을 뺀 값 중 Q1 − 1.5 × IQR 미만 또는 Q3 + 1.5
        × IQR 초과를 이상치 후보로 표시합니다. IQR은 3사분위수와 1사분위수의 차이입니다.
      </p>

      {/* 측정 척도 안내와 설정 창 */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dcdcdc] px-4 py-3 dark:border-[#4a4e66]">
        <div>
          <p className="text-[13px] font-bold">측정 척도 · 명–서–등–비 (NOIR)</p>
          <p className={`mt-0.5 text-[12px] ${mutedTextClass}`}>
            원본에는 등간척도가 없습니다. 객실 등급은 분석 목적에 따라 순서를 반영하거나 그룹만 구분할 수 있습니다.
          </p>
        </div>
        <Dialog>
          <DialogTrigger render={<Button className="h-8 rounded-lg text-[12px]" variant="outline" />}>
            <SlidersHorizontal aria-hidden="true" />
            측정 척도 설정
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>측정 척도 설정</DialogTitle>
              <DialogDescription>
                열마다 측정 척도를 바꿉니다. 표의 표시만 바뀌고 전처리 계산에는 쓰이지 않습니다.
              </DialogDescription>
            </DialogHeader>
            <ul className="grid max-h-[60vh] gap-2 overflow-y-auto">
              {catalog.features.map((item) => (
                <li className="flex items-center justify-between gap-3" key={item.feature_name}>
                  <span className="text-[13px]">
                    {item.korean_name}({item.feature_name})
                  </span>
                  <NativeSelect
                    aria-label={`${item.korean_name} 측정 척도`}
                    className="w-[150px] [&_select]:h-8 [&_select]:text-[13px]"
                    onChange={(event) =>
                      setScales((previous) => ({
                        ...previous,
                        [item.feature_name]: event.target.value,
                      }))
                    }
                    value={scales[item.feature_name] ?? item.scale}
                  >
                    {catalog.scale_options.map((option) => (
                      <NativeSelectOption key={option.value} value={option.value}>
                        {option.label} ({option.group_label})
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      </div>

      {/* 선택 현황과 일괄 선택 */}
      <div className="mt-5 mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className={`text-[13px] ${mutedTextClass}`}>
          원본 {catalog.features.length}개 ·{" "}
          <strong className="text-[#2b2b2b] dark:text-foreground">선택 피처 {selectedCount}개</strong> · 제외{" "}
          {excludedCount}개 · 정답 {targetCount}개
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button className="h-8 rounded-lg text-[12px]" onClick={selectAll} variant="outline">
            전체 선택
          </Button>
          <Button className="h-8 rounded-lg text-[12px]" onClick={selectRecommended} variant="outline">
            추천 선택
          </Button>
          <label className="flex items-center gap-1.5 text-[12px]">
            <Checkbox checked={hideExcluded} onCheckedChange={(checked) => setHideExcluded(checked)} />
            제외한 컬럼 숨기기
          </label>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#dcdcdc] dark:border-[#4a4e66]">
        <Table className="text-[13px]">
          <TableHeader className="bg-[#f3f3f5] dark:bg-[#272a3b]">
            <TableRow className="hover:bg-transparent">
              <TableHead className={`${headClass} w-12`}>사용</TableHead>
              <TableHead className={headClass}>컬럼</TableHead>
              <TableHead className={headClass}>자료형</TableHead>
              <TableHead className={headClass}>측정 척도</TableHead>
              <TableHead className={headClass}>결측 건수·비율</TableHead>
              <TableHead className={headClass}>이상치 후보</TableHead>
              <TableHead className={headClass}>처리 방법</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {catalog.features.map((item) => {
              const name = item.feature_name;
              const isUsed = item.is_target || Boolean(usedFeatures[name]);
              if (hideExcluded && !isUsed) return null;
              return (
                <TableRow className={isUsed ? undefined : "opacity-45"} key={name}>
                  <TableCell className={cellClass}>
                    {item.is_target ? (
                      <Lock aria-label="정답 컬럼은 항상 사용" className="size-4" />
                    ) : (
                      <Checkbox
                        aria-label={`${item.korean_name} 사용`}
                        checked={isUsed}
                        onCheckedChange={(checked) => {
                          setUsedFeatures((previous) => ({ ...previous, [name]: checked }));
                          clearResult();
                        }}
                      />
                    )}
                  </TableCell>
                  <TableCell className={cellClass}>
                    {item.korean_name}({name})
                  </TableCell>
                  <TableCell className={cellClass}>{item.data_type}</TableCell>
                  <TableCell className={cellClass}>
                    <ScaleCell scale={scales[name] ?? item.scale} scaleOptions={catalog.scale_options} />
                  </TableCell>
                  <TableCell className={cellClass}>
                    {item.missing_count}건 · {item.missing_rate}%
                  </TableCell>
                  <TableCell className={cellClass}>
                    {item.outlier_count === null ? (
                      "—"
                    ) : (
                      <>
                        <span>{item.outlier_count}건</span>
                        {item.outlier_lower !== null && item.outlier_upper !== null && (
                          <span className={`block text-[11px] ${mutedTextClass}`}>
                            {item.outlier_lower} 미만 · {item.outlier_upper} 초과
                          </span>
                        )}
                      </>
                    )}
                  </TableCell>
                  <TableCell className={cellClass}>
                    <MethodCell
                      disabled={!isUsed}
                      label={item.korean_name}
                      onChange={(value) => {
                        setMethods((previous) => ({ ...previous, [name]: value }));
                        clearResult();
                      }}
                      options={item.method_options}
                      value={methods[name] ?? item.default_method}
                    />
                  </TableCell>
                </TableRow>
              );
            })}

            <TableRow className="bg-[#f3f3f5] hover:bg-[#f3f3f5] dark:bg-[#272a3b] dark:hover:bg-[#272a3b]">
              <TableCell className="px-3 py-2.5" colSpan={7}>
                <span className="font-bold">파생 피처 · {derivedSelectedCount}개 선택</span>{" "}
                <span className={`ml-1 text-[12px] ${mutedTextClass}`}>
                  체크하면 전처리 결과에 새 열로 추가됩니다.
                </span>
              </TableCell>
            </TableRow>

            {catalog.derived_features.map((item) => {
              const name = item.feature_name;
              const isUsed = Boolean(usedDerived[name]);
              if (hideExcluded && !isUsed) return null;
              return (
                <TableRow key={name}>
                  <TableCell className={cellClass}>
                    <Checkbox
                      aria-label={`${item.korean_name} 사용`}
                      checked={isUsed}
                      onCheckedChange={(checked) => {
                        setUsedDerived((previous) => ({ ...previous, [name]: checked }));
                        clearResult();
                      }}
                    />
                  </TableCell>
                  <TableCell className={cellClass}>
                    {item.korean_name}({name})
                  </TableCell>
                  <TableCell className={cellClass}>{item.data_type}</TableCell>
                  <TableCell className={cellClass}>
                    <ScaleCell scale={item.scale} scaleOptions={catalog.scale_options} />
                  </TableCell>
                  <TableCell className={cellClass}>—</TableCell>
                  <TableCell className={cellClass}>—</TableCell>
                  <TableCell className={cellClass}>
                    <MethodCell
                      disabled={!isUsed}
                      label={item.korean_name}
                      onChange={(value) => {
                        setDerivedMethods((previous) => ({ ...previous, [name]: value }));
                        clearResult();
                      }}
                      options={item.method_options}
                      placeholder="방법 선택"
                      value={derivedMethods[name] ?? null}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <p className={`mt-3 text-[12px] ${mutedTextClass}`}>
        추천 선택은 승객 번호, 이름, 승차권 번호, 객실 번호를 제외합니다. 체크를 해제한 열은 학습 입력과 결과 표에서 빠지며
        원본은 유지됩니다.
      </p>

      <div className="mt-4 flex flex-col items-end gap-2">
        <Button
          className="h-10 rounded-[10px] bg-[#1f1f1f] px-5 text-[13px] font-[650] text-white hover:bg-black dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
          disabled={isApplying}
          onClick={handleApply}
        >
          {isApplying ? "적용 중..." : "전처리 적용"}
        </Button>
        {applyError && (
          <p className="text-[13px] font-[650]" role="alert">
            {applyError}
          </p>
        )}
      </div>

      {result && (
        <section aria-labelledby="preprocess-result-title" className="mt-6">
          <h3 className="scroll-mt-[142px] text-[16px] font-[750]" id="preprocess-result-title">
            03 전처리 결과
          </h3>
          <p className={`mt-1 mb-2.5 text-[13px] ${mutedTextClass}`}>
            {result.row_count}행 × {result.column_count}열 · 삭제된 행 {result.dropped_row_count}개 · 앞{" "}
            {result.preview_rows.length}행 미리보기
          </p>
          <div className="overflow-x-auto rounded-2xl border border-[#dcdcdc] dark:border-[#4a4e66]">
            <Table className="text-[13px]">
              <TableHeader className="bg-[#f3f3f5] dark:bg-[#272a3b]">
                <TableRow className="hover:bg-transparent">
                  {result.columns.map((column) => (
                    <TableHead className={headClass} key={column}>
                      {column}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className={`text-[12px] ${mutedTextClass}`}>
                  {result.missing_counts.map((count, index) => (
                    <TableCell className={cellClass} key={result.columns[index]}>
                      남은 결측 {count}
                    </TableCell>
                  ))}
                </TableRow>
                {result.preview_rows.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {row.map((value, columnIndex) => (
                      <TableCell className={cellClass} key={result.columns[columnIndex]}>
                        {formatCell(value)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </section>
  );
}
