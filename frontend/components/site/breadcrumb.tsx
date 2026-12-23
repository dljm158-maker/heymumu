"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAGE_GUTTER } from "@/components/site/page-container";
import { AGENTS } from "@/lib/agents.config";

// 주소 → 화면에 보일 이름. 새 페이지를 만들면 여기에 추가한다.
const PAGE_LABELS: Record<string, string> = {
  "/titanic": "타이타닉",
  "/titanic/train": "학습 데이터",
  "/titanic/test": "테스트 데이터",
  "/titanic/survivors": "생존자",
  "/saju": "사주",
  "/cctv": "서울 CCTV",
  "/cctv/map": "CCTV 지도",
  "/cctv/analysis": "그래프 크게 보기",
  "/feature": "피처 작업",
  "/admin": "관리자",
  // 관리자 AI 오피스의 에이전트 상세 화면 (예: /admin/mail-manager → 메일 관리자)
  ...Object.fromEntries(AGENTS.map((agent) => [`/admin/${agent.id}`, agent.name])),
  "/admin/gamer": "게임 개발실",
};

// 현재 위치 표시(예: 홈 > 타이타닉 > 학습 데이터). 메인 화면(/)과 목록에 없는 주소에서는 보이지 않는다.
export function Breadcrumb() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const paths = segments.map((_, index) => `/${segments.slice(0, index + 1).join("/")}`);

  if (paths.length === 0 || paths.some((path) => !(path in PAGE_LABELS))) return null;

  return (
    <nav
      aria-label="현재 위치"
      className={cn("border-t border-border py-3 max-[480px]:px-4", PAGE_GUTTER)}
    >
      <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
        <li>
          <Link className="rounded hover:text-foreground hover:underline" href="/">
            홈
          </Link>
        </li>
        {paths.map((path, index) => {
          const last = index === paths.length - 1;
          return (
            <Fragment key={path}>
              <li aria-hidden="true">
                <ChevronRight className="size-3.5" />
              </li>
              <li>
                {last ? (
                  <span aria-current="page" className="font-bold text-foreground">
                    {PAGE_LABELS[path]}
                  </span>
                ) : (
                  <Link className="rounded hover:text-foreground hover:underline" href={path}>
                    {PAGE_LABELS[path]}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
