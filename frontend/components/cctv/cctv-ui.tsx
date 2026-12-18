import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// CCTV 화면 여러 구역이 함께 쓰는 모양.
export const mutedClass = "text-[13px] text-[#777] dark:text-muted-foreground";
export const borderClass = "border-[#e2e2e2] dark:border-[#353850]";
export const boxClass = `rounded-2xl border bg-card p-5 ${borderClass}`;
export const tableHeadRowClass = "bg-[#ececee] hover:bg-[#ececee] dark:bg-[#2a2d40] dark:hover:bg-[#2a2d40]";
export const codeClass =
  "rounded bg-[#ececec] px-1.5 py-0.5 font-mono text-[12px] dark:bg-[#353850]";
export const darkPanelClass = "rounded-2xl bg-[#1f1f1f] p-5 text-[#f2f2f2]";

// 데이터 파일을 아직 추가하지 않아 비어 있는 값. 데이터가 들어오면 그 값을 보여 준다.
export const EMPTY_VALUE = "—";
export const EMPTY_NOTE = "데이터를 추가하면 표시됩니다.";

export function showValue(value: string | null): string {
  return value ?? EMPTY_VALUE;
}

export function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 className="mb-4 text-[20px] font-[750]" id={id}>
      {children}
    </h2>
  );
}

export function SubTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cn("mt-7 mb-3 text-[16px] font-[750]", className)}>{children}</h3>;
}

// 그래프·지도처럼 데이터가 있어야 그릴 수 있는 자리.
export function EmptyFrame({ className, label }: { className?: string; label: string }) {
  return (
    <div
      className={cn(
        "grid min-h-[240px] place-items-center rounded-xl border border-dashed border-[#cfcfcf] bg-[#fafafa] p-6 text-center dark:border-[#4a4e66] dark:bg-[#1e2030]",
        className,
      )}
    >
      <div>
        <p className="text-[14px] font-bold">{label}</p>
        <p className={`mt-1 ${mutedClass}`}>{EMPTY_NOTE}</p>
      </div>
    </div>
  );
}

export function DownArrow() {
  return (
    <p aria-hidden="true" className="py-1.5 text-center text-[13px] text-muted-foreground">
      ↓
    </p>
  );
}
