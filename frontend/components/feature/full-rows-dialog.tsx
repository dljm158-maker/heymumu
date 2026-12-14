"use client";

import { useState } from "react";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { readAsBase64 } from "@/components/site/contact-dialog";

const ROWS_API_URL = apiUrl("/feature/rows");

// POST /feature/rows 응답 (백엔드 FileRows와 같은 모양)
type FileRows = {
  filename: string;
  row_count: number;
  columns: string[];
  rows: Record<string, string | null>[];
};

function isFileRows(value: unknown): value is FileRows {
  return (
    typeof value === "object" &&
    value !== null &&
    "columns" in value &&
    Array.isArray(value.columns) &&
    "rows" in value &&
    Array.isArray(value.rows)
  );
}

// 전체 보기: 올린 CSV·엑셀 파일(엑셀은 첫 번째 시트)을 백엔드에 다시 보내 모든 행을 받아 팝업 표로 보여 준다.
export function FullRowsDialog({ file }: { file: File }) {
  const [data, setData] = useState<FileRows | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadRows() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(ROWS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file: { filename: file.name, content_base64: await readAsBase64(file) },
        }),
      });
      const responseBody: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setError(
          hasErrorDetail(responseBody)
            ? responseBody.detail
            : `전체 행을 불러오지 못했습니다. (HTTP ${response.status})`,
        );
        return;
      }
      if (!isFileRows(responseBody)) {
        setError("백엔드에서 올바르지 않은 응답을 받았습니다.");
        return;
      }
      setData(responseBody);
    } catch {
      setError("백엔드에 연결할 수 없어 전체 행을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        // 처음 열 때만 불러온다. 실패했으면 다시 열 때 다시 시도한다.
        if (open && !data && !loading) void loadRows();
      }}
    >
      <DialogTrigger render={<Button size="sm" variant="outline" />}>전체 보기</DialogTrigger>
      <DialogContent className="flex h-[85dvh] flex-col gap-3 p-5 sm:max-w-[min(1400px,calc(100%-2rem))]">
        <div className="flex flex-col gap-1 pr-8">
          <DialogTitle className="text-[16px] font-bold">{file.name}</DialogTitle>
          <DialogDescription>
            {data
              ? `전체 ${data.row_count.toLocaleString()}행 · ${data.columns.length}열`
              : "전체 행을 불러오는 중입니다."}
          </DialogDescription>
        </div>

        {loading && <p className="text-[14px] text-muted-foreground">불러오는 중...</p>}
        {error && (
          <p className="text-[14px] font-semibold text-destructive" role="alert">
            {error}
          </p>
        )}

        {data && (
          // 가로·세로 모두 이 상자 안에서 스크롤하고, 열 이름 줄은 위에 붙어 있다.
          <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-line">
            <table className="w-full caption-bottom text-sm">
              <TableHeader className="sticky top-0 z-10 bg-popover">
                <TableRow>
                  <TableHead className="text-muted-foreground">#</TableHead>
                  {data.columns.map((column) => (
                    <TableHead key={column}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((row, index) => (
                  <TableRow key={index}>
                    <TableCell className="text-muted-foreground">{index + 1}</TableCell>
                    {data.columns.map((column) => (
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
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
