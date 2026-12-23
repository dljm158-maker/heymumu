"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { House, LayoutGrid, ShieldUser, Sofa, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OfficeRoomSync } from "@/components/office/office-room-sync";
import { PAGE_GUTTER } from "@/components/site/page-container";
import { GoogleUserMenu, NO_ACCESS } from "@/components/site/google-user-menu";
import type { HeaderAccess } from "@/components/site/google-user-menu";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";
import { isAdminPath, useAdminStore } from "@/lib/stores/admin-store";
import { useMemberStore } from "@/lib/stores/member-store";
import { useAdminLogout } from "@/lib/use-admin-logout";

// 런처 안의 바로가기 아이콘. 새 아이콘은 이 목록 끝에 추가한다. adminOnly는 관리자에게만 보인다.
const SHORTCUTS = [
  { href: "/login", label: "로그인", image: null, width: 0, height: 0, adminOnly: false },
  { href: "/feature", label: "피처 작업", image: "/titanic.png", width: 256, height: 197, adminOnly: true },
  { href: "/saju", label: "사주", image: "/saju.svg", width: 144, height: 144, adminOnly: false },
  { href: "/cctv", label: "CCTV", image: "/cctv.svg", width: 144, height: 144, adminOnly: false },
];

const loginButtonClass =
  "h-[54px] min-w-[130px] rounded-lg px-6 text-[17px] font-[650] hover:bg-[#333] dark:hover:bg-white max-[480px]:h-[42px] max-[480px]:min-w-[100px]";

// 메인 화면에서 런처 옆에 보일 아이콘. 관리자: 관리자 페이지와 라운지, 3팀: 사무실(역할을 고르는 오피스로 간다)과 라운지, 다른 팀: 라운지
function accessLinks(access: HeaderAccess) {
  const links = [];
  if (access.is_admin) links.push({ href: "/admin", label: "관리자 페이지", icon: ShieldUser });
  else if (access.can_enter_office) links.push({ href: ROLE_OFFICE_HREF, label: "사무실", icon: ShieldUser });
  if (access.can_enter_lounge) links.push({ href: "/lounge", label: "공용 라운지", icon: Sofa });
  return links;
}

// 런처와 그 옆 아이콘이 함께 쓰는 둥근 버튼 모양
const roundIconClass =
  "grid size-[52px] flex-none place-items-center rounded-full border-2 border-line bg-white hover:bg-[#ececec] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0b5cab] dark:bg-[#1e2030] dark:hover:bg-[#353850] max-[480px]:size-10";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const unlocked = useAdminStore((state) => state.unlocked);
  const { logOut, failed: logoutFailed } = useAdminLogout();
  const loggedIn = isAdminPath(pathname) && unlocked;
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [menuAccess, setMenuAccess] = useState<HeaderAccess>(NO_ACCESS);
  // 팀원 화면이 방금 확인한 내 정보가 있으면 그것을 쓴다. (비밀번호를 정한 직후 아이콘이 바로 나오게)
  const profile = useMemberStore((state) => state.profile);
  const access: HeaderAccess = profile ?? menuAccess;
  const mustSetPassword = !access.password_set && pathname !== "/mypage";
  const showHome = loggedIn || pathname === "/lounge" || pathname === "/office" || pathname.startsWith("/office/");
  const shortcuts = SHORTCUTS.filter((shortcut) => !shortcut.adminOnly || access.is_admin || loggedIn);

  // 비밀번호를 정하기 전에는 메인 화면을 포함한 다른 화면으로 갈 수 없다.
  useEffect(() => {
    if (mustSetPassword) router.replace("/mypage");
  }, [mustSetPassword, router]);

  return (
    <header
      className={cn(
        "sticky top-0 z-[5] grid min-h-[108px] grid-cols-[minmax(max-content,1fr)_minmax(0,960px)_minmax(max-content,1fr)] items-start gap-x-10 gap-y-4 bg-background pt-4 pb-6 text-[#242424] dark:text-foreground",
        PAGE_GUTTER,
        "max-[480px]:min-h-[100px] max-[480px]:grid-cols-[auto_minmax(0,1fr)] max-[480px]:gap-3 max-[480px]:px-4 max-[480px]:pt-2 max-[480px]:pb-4",
      )}
    >
      <OfficeRoomSync enabled={access.can_enter_office || loggedIn} />
      <div className="-ml-3 flex flex-none flex-col items-center gap-1.5 justify-self-start max-[480px]:-ml-1.5">
        <Link
          aria-label="메인 페이지로 이동"
          className="group block rounded-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0b5cab]"
          href="/"
          title="홈"
        >
          <Image
            alt=""
            className="block h-auto w-[66px] flex-none transition-[transform,filter] duration-150 group-hover:scale-105 group-hover:drop-shadow-[0_2px_4px_rgb(0_0_0/20%)] group-hover:brightness-[1.08] max-[480px]:w-[46px]"
            height={352}
            priority
            src="/logo/logo-mark.png"
            width={387}
          />
        </Link>
        <span className="font-brand text-[20px] leading-none font-bold tracking-[-0.01em] text-[#1b1b3a] dark:text-foreground max-[480px]:text-[15px]">
          Hey, MUMU
        </span>
      </div>

      {/* 가운데 열: 검색창. 검색창(높이 56px)의 가운데를 왼쪽 로고 덩어리의 가운데(43px)에 맞추려고 15px 내린다. */}
      <div className="mt-[15px] flex min-w-0 flex-col gap-[18px] max-[480px]:col-span-full max-[480px]:row-start-2 max-[480px]:mt-0">
        {/* 검색창은 메인 화면(/)에서만 보인다. */}
        {pathname === "/" && (
          <label className="relative block w-full text-[#15161f]">
            <span className="sr-only">검색</span>
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-[22px] size-5 -translate-y-1/2 fill-none stroke-current stroke-[2.2] [stroke-linecap:round] max-[480px]:left-[18px] max-[480px]:size-[18px]"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            <Input
              className="h-14 rounded-full border-[#333] bg-white pr-6 pl-[54px] text-[16px] text-[#15161f] placeholder:text-[#757575] md:text-[16px] dark:border-[#e6e7ee] dark:bg-[#e6e7ee] dark:placeholder:text-[#5d6175] max-[480px]:h-11 max-[480px]:pl-[46px]"
              placeholder="Search..."
              type="search"
            />
          </label>
        )}
      </div>

      <div className="flex min-h-[60px] items-center justify-end gap-[22px] justify-self-end max-[480px]:min-h-0 max-[480px]:flex-wrap max-[480px]:gap-3">
        {/* 로그인했으면 이름과 로그아웃 버튼. 관리자 화면에서는 아래 Log-out 버튼만 보여 준다. */}
        {!isAdminPath(pathname) && <GoogleUserMenu onAccessChange={setMenuAccess} />}
        {/* 관리자 화면, 사무실, 라운지에서 메인으로 돌아가는 버튼. 로그인은 그대로 유지된다. */}
        {showHome && (
          <Link
            className="inline-flex h-[54px] flex-none items-center gap-2 rounded-lg border-2 border-line bg-white px-5 text-[17px] font-[650] hover:bg-[#ececec] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0b5cab] dark:bg-[#1e2030] dark:hover:bg-[#353850] max-[480px]:h-[42px] max-[480px]:gap-1.5 max-[480px]:px-2.5 max-[480px]:text-[14px]"
            href="/"
          >
            <House aria-hidden="true" className="size-5" />홈
          </Link>
        )}
        {/* 관리자 화면이 열려 있을 때만 Log-out 버튼을 보여 준다. 로그인은 런처에서 들어간다. */}
        {loggedIn && (
          <Button
            className={loginButtonClass}
            onClick={logOut}
          >
            {logoutFailed ? "다시 시도" : "Log-out"}
          </Button>
        )}
        {pathname === "/" &&
          accessLinks(access).map(({ href, label, icon: Icon }) => (
            <Link aria-label={label} className={roundIconClass} href={href} key={href} title={label}>
              <Icon aria-hidden="true" className="size-6 max-[480px]:size-5" />
            </Link>
          ))}
        <Popover onOpenChange={setLauncherOpen} open={launcherOpen}>
          <PopoverTrigger
            aria-label="런처 열기"
            className={cn(
              roundIconClass,
              launcherOpen && "bg-[#ececec] dark:bg-[#353850]",
            )}
            title="런처"
          >
            <LayoutGrid aria-hidden="true" className="size-6 max-[480px]:size-5" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto rounded-2xl p-5 shadow-[0_4px_16px_rgb(0_0_0/12%)]"
            sideOffset={10}
          >
            <ul className="grid grid-cols-3 gap-x-6 gap-y-4">
              {shortcuts.map((shortcut) => {
                const active = pathname === shortcut.href;
                return (
                  <li key={shortcut.href}>
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex w-[84px] flex-col items-center gap-2 rounded-xl px-2 py-3 text-[13px] font-semibold hover:bg-muted focus-visible:outline-3 focus-visible:outline-[#0b5cab]",
                        active && "bg-muted",
                      )}
                      href={shortcut.href}
                      onClick={() => setLauncherOpen(false)}
                    >
                      <span className="grid size-11 place-items-center overflow-hidden rounded-full border-2 border-line bg-white dark:bg-[#1e2030]">
                        {shortcut.image ? (
                          <Image
                            alt=""
                            className="size-[84%] object-contain mix-blend-multiply dark:mix-blend-screen dark:invert"
                            height={shortcut.height}
                            src={shortcut.image}
                            width={shortcut.width}
                          />
                        ) : (
                          <UserRound aria-hidden="true" className="size-6" />
                        )}
                      </span>
                      {shortcut.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </PopoverContent>
        </Popover>
        <ThemeToggle />
      </div>
    </header>
  );
}
