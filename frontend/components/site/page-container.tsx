import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// 화면이 넓어도 콘텐츠가 1780px을 넘지 않게 양옆 여백을 늘린다.
export const PAGE_GUTTER = "px-[max(24px,calc((100vw-1780px)/2))]";

export function PageContainer({ className, ...props }: ComponentProps<"main">) {
  return (
    <main
      className={cn(
        "flex flex-col pb-5 text-[#242424] dark:text-foreground max-[480px]:px-4 max-[480px]:pb-3",
        PAGE_GUTTER,
        className,
      )}
      {...props}
    />
  );
}

export function PageContent({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("w-full max-w-[1780px] flex-1 self-center", className)}
      {...props}
    />
  );
}
