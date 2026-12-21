"use client";

import { useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { useRouter } from "next/navigation";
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

const UPLOAD_API_URL = apiUrl("/feature/upload");
const ROWS_API_URL = apiUrl("/feature/rows");
// 백엔드 feature_service.py의 ACCEPTED_EXTENSIONS와 같다. (.xlsx는 openpyxl, .xls는 xlrd로 읽는다)
const ACCEPTED_EXTENSIONS = [".csv", ".xlsx", ".xls"];
// 백엔드 feature_model.py의 UPLOAD_MAX_FILES, feature_service.py의 UPLOAD_MAX_FILE_BYTES와 같다.
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
// 타이타닉 train.csv와 test.csv에 모두 있는 열. 이 열이 다 있으면 타이타닉 데이터로 본다.
const TITANIC_COLUMNS = [
  "PassengerId",
  "Pclass",
  "Name",
  "Sex",
  "Age",
  "SibSp",
  "Parch",
  "Ticket",
  "Fare",
  "Cabin",
  "Embarked",
];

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

type FileRows = {
  filename: string;
  row_count: number;
  columns: string[];
  rows: Record<string, string | null>[];
};

type UploadedFile = FileSummary & {
  rows: Record<string, string | null>[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === "string");
}

function isFileSummary(value: unknown): value is FileSummary {
  return (
    isRecord(value) &&
    typeof value.filename === "string" &&
    typeof value.row_count === "number" &&
    typeof value.column_count === "number" &&
    isStringArray(value.columns) &&
    Array.isArray(value.preview_rows)
  );
}

function isUploadResult(value: unknown): value is UploadResult {
  return (
    isRecord(value) &&
    Array.isArray(value.files) &&
    value.files.every(isFileSummary)
  );
}

function isFileRows(value: unknown): value is FileRows {
  if (
    !isRecord(value) ||
    typeof value.filename !== "string" ||
    typeof value.row_count !== "number" ||
    !isStringArray(value.columns) ||
    !Array.isArray(value.rows)
  ) {
    return false;
  }
  const columns = value.columns;
  return value.rows.every(
    (row: unknown) =>
      isRecord(row) &&
      columns.every((column) => row[column] === null || typeof row[column] === "string"),
  );
}

function isTitanicFile(summary: FileSummary): boolean {
  return TITANIC_COLUMNS.every((column) => summary.columns.includes(column));
}

// 값이 모두 숫자인 열은 자릿수를 비교하기 쉽게 오른쪽으로 맞춘다.
function isNumericColumn(rows: FileRows["rows"], column: string): boolean {
  const values = rows.map((row) => row[column]).filter((value) => value !== null);
  return values.length > 0 && values.every((value) => /^-?\d+(\.\d+)?$/.test(value));
}

// 파일 업로드: CSV·엑셀 파일을 끌어다 놓거나 고르면 바로 백엔드로 보내
// backend/spokes/Launcher/feature/data에 저장하고, 백엔드가 읽은 요약을 보여 준다. 같은 이름의 파일은 덮어쓴다.
// 타이타닉 데이터를 올리면 표 대신 타이타닉 화면(/titanic)으로 이동한다.
export function FileUpload() {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [summaries, setSummaries] = useState<UploadedFile[]>([]);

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
    let uploadSucceeded = false;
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
      uploadSucceeded = true;
      if (responseBody.files.some(isTitanicFile)) {
        router.push("/titanic");
        return;
      }
      const uploadedFiles = await Promise.all(
        responseBody.files.map(async (summary): Promise<UploadedFile> => {
          const rowsResponse = await fetch(ROWS_API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ filename: summary.filename }),
          });
          const rowsBody: unknown = await rowsResponse.json().catch(() => null);
          if (!rowsResponse.ok) {
            throw new Error(
              hasErrorDetail(rowsBody)
                ? rowsBody.detail
                : `전체 행을 불러오지 못했습니다. (HTTP ${rowsResponse.status})`,
            );
          }
          if (
            !isFileRows(rowsBody) ||
            rowsBody.filename !== summary.filename ||
            rowsBody.row_count !== summary.row_count ||
            rowsBody.columns.length !== summary.columns.length ||
            rowsBody.columns.some((column, index) => column !== summary.columns[index])
          ) {
            throw new Error("백엔드에서 올바른 전체 행 응답을 받지 못했습니다.");
          }
          return { ...summary, rows: rowsBody.rows };
        }),
      );
      // 이번에 저장한 파일을 위에 두고, 같은 이름의 예전 결과는 바꾼다.
      const savedNames = new Set(uploadedFiles.map((summary) => summary.filename));
      setSummaries((current) => [
        ...uploadedFiles,
        ...current.filter((summary) => !savedNames.has(summary.filename)),
      ]);
    } catch (caughtError) {
      const detail =
        caughtError instanceof Error ? ` ${caughtError.message}` : "";
      setError(
        uploadSucceeded
          ? `파일은 저장됐지만 전체 행을 불러오지 못했습니다.${detail}`
          : "백엔드에 연결할 수 없어 파일을 저장하지 못했습니다.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <section aria-label="파일 업로드" className="flex scroll-mt-[142px] flex-col gap-4" id="file-upload">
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
          {uploading ? "파일과 전체 데이터를 불러오는 중..." : "파일을 여기로 끌어다 놓거나 클릭해서 고르세요"}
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

      {summaries.map((summary) => {
        const numericColumns = new Set(
          summary.columns.filter((column) => isNumericColumn(summary.rows, column)),
        );
        return (
          <article
            className="flex flex-col gap-3 rounded-2xl border border-line p-5"
            key={summary.filename}
          >
            {/* 파일 이름과 전체 행·열 수 */}
            <div className="flex items-start justify-between gap-3">
              <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[16px] font-bold">{summary.filename}</span>
                <span className="text-[13px] text-muted-foreground">
                  전체 {summary.row_count.toLocaleString()}행 · {summary.column_count}열 · 저장됨
                </span>
              </h2>
            </div>
            {/* 표 안에서만 스크롤하고, 열 이름은 위에 고정한다. */}
            <div className="overflow-hidden rounded-xl border border-border [&>[data-slot=table-container]]:max-h-[480px] [&>[data-slot=table-container]]:overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-muted">
                  <TableRow>
                    {summary.columns.map((column) => (
                      <TableHead
                        className={cn("px-4 font-semibold", numericColumns.has(column) && "text-right")}
                        key={column}
                      >
                        {column}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.rows.map((row, index) => (
                    <TableRow key={index}>
                      {summary.columns.map((column) => (
                        <TableCell
                          className={cn(
                            "px-4",
                            numericColumns.has(column) && "text-right tabular-nums",
                            row[column] === null && "text-muted-foreground",
                          )}
                          key={column}
                        >
                          {row[column] ?? "-"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </article>
        );
      })}
    </section>
  );
}
