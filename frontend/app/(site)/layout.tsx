import type { ReactNode } from "react";
import { AdminLock } from "@/components/site/admin-lock";
import { Breadcrumb } from "@/components/site/breadcrumb";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

// 상단 헤더, 현재 위치 표시, 하단 푸터를 함께 쓰는 화면들(로그인 화면 제외).
// 내용이 짧아도 푸터가 화면 맨 아래에 붙도록 세로로 꽉 채운다.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <AdminLock />
      <SiteHeader />
      <Breadcrumb />
      {children}
      <SiteFooter />
    </div>
  );
}
