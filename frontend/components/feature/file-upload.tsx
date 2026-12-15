"use client";

import { useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { Upload } from "lucide-react";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { readAsBase64 } from "@/components/site/contact-dialog";
import { FullRowsDialog } from "@/components/feature/full-rows-dialog";
import { FeatureTable } from "@/components/titanic/feature-table";

const UPLOAD_API_URL = apiUrl("/feature/upload");
// 백엔드 feature_service.py의 ACCEPTED_EXTENSIONS와 같다. (.xlsx는 openpyxl, .xls는 xlrd로 읽는다)
const ACCEPTED_EXTENSIONS = [".csv", ".xlsx", ".xls"];
// 백엔드 feature_model.py의 UPLOAD_MAX_FILES, feature_service.py의 UPLOAD_MAX_FILE_BYTES와 같다.
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

// POST /feature/upload 응답 (백엔드 FileSummary, UploadResult와 같은 모양)
type FileSummary = {
  filename: string;
  row_count: number;
  column_count: number;
  columns: string[];
  preview_rows: Record<string, string | null>[];
};

type UploadResult = {
  files: FileSummary[];
};

function isUploadResult(value: unknown): value is UploadResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "files" in value &&
    Array.isArray(value.files)
  );
}

// 파일 업로드: CSV·엑셀 파일을 끌어다 놓거나 고르면 바로 백엔드로 보내
// backend/Launcher/feature/data에 저장하고, 백엔드가 읽은 요약을 보여 준다. 같은 이름의 파일은 덮어쓴다.
export function FileUpload() {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [summaries, setSummaries] = useState<FileSummary[]>([]);
  // 전처리 적용을 눌러 성공해야 업로드 파일 미리보기를 보여 준다.
  const [applied, setApplied] = useState(false);

  function addFiles(selected: File[]) {
    if (uploading || selected.length === 0) return;
    if (
      selected.some(
        (file) =>
          !ACCEPTED_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension)),
      )
    ) {
      setError("CSV(.csv) 또는 엑셀(.xlsx, .xls) 파일만 올릴 수 있습니다.");
      return;
    }
    if (selected.some((file) => file.size === 0 || file.size > MAX_FILE_BYTES)) {
      setError("비어 있지 않고 10MB 이하인 파일만 올릴 수 있습니다.");
      return;
    }
    if (selected.length > MAX_FILES) {
      setError(`파일은 한 번에 최대 ${MAX_FILES}개까지 올릴 수 있습니다.`);
      return;
    }
    void upload(selected);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []));
    // 같은 파일을 지웠다가 다시 고를 수 있게 선택값을 비운다.
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  }

  async function upload(files: File[]) {
    setUploading(true);
    setError(null);
    try {
      const body = {
        files: await Promise.all(
          files.map(async (file) => ({
            filename: file.name,
            content_base64: await readAsBase64(file),
          })),
        ),
      };
      const response = await fetch(UPLOAD_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const responseBody: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setError(
          hasErrorDetail(responseBody)
            ? responseBody.detail
            : `파일을 저장하지 못했습니다. (HTTP ${response.status})`,
        );
        return;
      }
      if (!isUploadResult(responseBody)) {
        setError("백엔드에서 올바르지 않은 응답을 받았습니다.");
        return;
      }
      // 이번에 저장한 파일을 위에 두고, 같은 이름의 예전 결과는 바꾼다.
      const savedNames = new Set(responseBody.files.map((summary) => summary.filename));
      setSummaries((current) => [
        ...responseBody.files,
        ...current.filter((summary) => !savedNames.has(summary.filename)),
      ]);
      // 새 파일을 올리면 미리보기를 다시 접고, 전처리 적용을 눌러야 펼친다.
      setApplied(false);
    } catch {
      setError("백엔드에 연결할 수 없어 파일을 저장하지 못했습니다.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section aria-label="파일 업로드" className="flex flex-col gap-4">
      <label
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line px-6 py-14 text-center hover:bg-muted focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[#0b5cab]",
          dragging && "border-[#0b5cab] bg-muted",
          uploading && "pointer-events-none opacity-60",
        )}
        onDragLeave={() => setDragging(false)}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDrop={handleDrop}
      >
        <Upload aria-hidden="true" className="size-10 text-muted-foreground" />
        <span className="text-[16px] font-semibold">
          {uploading ? "저장 중..." : "파일을 여기로 끌어다 놓거나 클릭해서 고르세요"}
        </span>
        <span className="text-[13px] text-muted-foreground">
          CSV·엑셀(.csv, .xlsx, .xls) 파일, 한 번에 최대 {MAX_FILES}개, 파일당 10MB 이하 · 놓는 즉시 저장됩니다
        </span>
        <input
          accept={ACCEPTED_EXTENSIONS.join(",")}
          className="sr-only"
          disabled={uploading}
          multiple
          onChange={handleChange}
          type="file"
        />
      </label>

      {error && (
        <p className="text-[14px] font-semibold text-destructive" role="alert">
          {error}
        </p>
      )}

      {/* 파일을 하나라도 올리면 피처·파생 피처 표와 전처리 적용 화면을 보여 준다. (분석 대상은 백엔드의 train.csv) */}
      {summaries.length > 0 && <FeatureTable onApplied={() => setApplied(true)} />}

      {applied && summaries.map((summary) => {
        return (
          <article
            className="flex flex-col gap-3 rounded-2xl border border-line p-5"
            key={summary.filename}
          >
            {/* 제목 줄: 왼쪽은 파일 이름·행·열 수, 오른쪽 위는 전체 보기 버튼 */}
            <div className="flex items-start justify-between gap-3">
              <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[16px] font-bold">{summary.filename}</span>
                <span className="text-[13px] text-muted-foreground">
                  {summary.row_count.toLocaleString()}행 · {summary.column_count}열 · 저장됨
                </span>
              </h2>
              <FullRowsDialog filename={summary.filename} />
            </div>
            <p className="text-[13px] text-muted-foreground">앞 {summary.preview_rows.length}행 미리보기</p>
            <Table>
              <TableHeader>
                <TableRow>
                  {summary.columns.map((column) => (
                    <TableHead key={column}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.preview_rows.map((row, index) => (
                  <TableRow key={index}>
                    {summary.columns.map((column) => (
                      <TableCell
                        className={cn(row[column] === null && "text-muted-foreground")}
                        key={column}
                      >
                        {row[column] ?? "(비어 있음)"}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </article>
        );
      })}
    </section>
  );
}
