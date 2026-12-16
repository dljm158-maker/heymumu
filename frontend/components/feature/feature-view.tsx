"use client";

import { FileUpload } from "@/components/feature/file-upload";
import { PageToc } from "@/components/site/page-toc";
import type { TocGroup } from "@/components/site/page-toc";

const TOC_GROUPS: TocGroup[] = [
  {
    title: "데이터",
    items: [{ id: "file-upload", label: "파일 업로드" }],
  },
];

// 피처 작업 화면은 업로드한 파일의 저장 결과와 미리보기를 보여 준다.
export function FeatureView() {
  return (
    <>
      <PageToc groups={TOC_GROUPS}>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[24px] font-bold">피처 작업</h1>
          <p className="text-[15px] text-muted-foreground">작업할 CSV·엑셀 파일을 올려 주세요. 엑셀은 첫 번째 시트를 보여 줍니다.</p>
        </div>
      </PageToc>
      <FileUpload />
    </>
  );
}
