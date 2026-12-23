"use client";

import { cn } from "@/lib/utils";
import { useAdminLogout } from "@/lib/use-admin-logout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AgentOffice } from "@/components/admin/agent-office";
import { AgentList } from "@/components/admin/agent-list";
import { useRoleOffice } from "@/components/office/role-office";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const RECENT_CONTENTS = [
  { title: "Understanding Modern UI Patterns", date: "2025-05-10", status: "Published" },
  { title: "Optimizing Team Collaboration", date: "2025-05-08", status: "Draft" },
  { title: "Advanced Automation Techniques", date: "2025-05-02", status: "Published" },
  { title: "Design Systems at Scale", date: "2025-04-29", status: "Review" },
];

const SECTIONS = ["Dashboard", "AI Agent", "Content", "Social Links", "Settings"];

// 관리자 화면은 각진 1px 테두리를 쓴다.
const frameClass = "border border-[#333] dark:border-[#6a6e86]";
const darkButtonClass =
  "h-auto rounded-none bg-[#111] text-[16px] font-[650] text-white hover:bg-[#333] dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white";
const cellClass =
  "h-auto border border-[#333] p-3 text-left whitespace-normal [overflow-wrap:anywhere] dark:border-[#6a6e86] max-[600px]:p-2 max-[600px]:text-[13px]";

export function AdminDashboard() {
  const { logOut, failed: logoutFailed } = useAdminLogout();
  // 오피스와 목록이 같은 움직임(화면 연출)과 같은 선택을 보여 준다.
  const { statuses, updateStatus, selected, setSelected } = useRoleOffice();

  return (
    <main className="min-h-screen px-8 pt-7 pb-4 text-[#333] dark:text-foreground max-[900px]:px-4 max-[900px]:pt-5 max-[900px]:pb-3">
      <header className="mb-12 grid grid-cols-[minmax(220px,0.9fr)_minmax(280px,1.5fr)_minmax(270px,1fr)] items-center gap-8 max-[900px]:mb-8 max-[900px]:grid-cols-[1fr_auto] max-[900px]:gap-4 max-[600px]:grid-cols-1">
        <h1 className="text-[24px] font-bold max-[600px]:text-[20px]">meetmooai Admin</h1>
        <label className="max-[900px]:col-span-full max-[900px]:row-start-2 max-[600px]:col-auto max-[600px]:row-auto">
          <span className="sr-only">검색</span>
          <Input
            className="h-12 rounded-md border-[#333] px-3 text-[16px] md:text-[16px] dark:border-[#6a6e86] dark:bg-[#1e2030] dark:text-[#e6e7ee]"
            placeholder="Search..."
            type="search"
          />
        </label>
        <div className="flex justify-end gap-4 max-[600px]:justify-start">
          <span className={cn("inline-flex min-h-11 items-center justify-center px-4 font-[650]", frameClass, "border-[#222]")}>
            Admin User
          </span>
          <Button
            className={cn("min-h-11 min-w-[120px] border-[#222] px-4", darkButtonClass, "dark:border-[#6a6e86]")}
            onClick={logOut}
          >
            {logoutFailed ? "다시 시도" : "LOG-OUT"}
          </Button>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1780px] grid-cols-[minmax(210px,280px)_minmax(0,1fr)] gap-16 max-[900px]:grid-cols-1 max-[900px]:gap-7">
        <nav
          aria-label="관리자 메뉴"
          className="flex flex-col gap-3.5 max-[900px]:grid max-[900px]:grid-cols-[repeat(auto-fit,minmax(130px,1fr))] max-[900px]:gap-2"
        >
          {SECTIONS.map((section, index) => (
            <div
              aria-current={index === 0 ? "page" : undefined}
              className={cn(
                "flex min-h-[60px] items-center px-3.5 text-[18px] font-[650] max-[900px]:min-h-12 max-[900px]:px-2.5 max-[900px]:text-[15px]",
                frameClass,
                index === 0 && "bg-[#111] text-white dark:bg-[#e6e7ee] dark:text-[#15161f]",
              )}
              key={section}
            >
              {section}
            </div>
          ))}
        </nav>

        <section aria-labelledby="admin-title">
          <div className="mb-[42px] max-[600px]:mb-7">
            <h2 className="text-[38px] font-bold max-[600px]:text-[32px]" id="admin-title">
              Dashboard
            </h2>
            <p className="mt-3 text-[17px] text-[#586273] dark:text-[#a3a7ba]">
              Overview of system metrics, recent activities, and AI agent configuration.
            </p>
          </div>

          <section aria-labelledby="agent-office-title" className={cn("mb-10 max-[600px]:mb-7", frameClass)}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#333] px-5 py-3 dark:border-[#6a6e86]">
              <h3 className="text-[20px] font-bold" id="agent-office-title">
                AI Office
              </h3>
              <p className="text-[13px] text-[#6b7280] dark:text-[#a3a7ba]">
                화면 연출 · 역할 캐릭터를 누르고 “사무실로 이동”을 눌러 주세요
              </p>
            </div>
            <AgentOffice onSelect={setSelected} onStatus={updateStatus} selected={selected} statuses={statuses} />
          </section>

          <div className="grid grid-cols-2 items-start gap-8 max-[900px]:grid-cols-1">
            <section aria-labelledby="agent-status-title" className={cn("min-w-0 p-7 max-[900px]:p-5", frameClass)}>
              <h3
                className="mb-[18px] border-b border-[#333] pb-[18px] text-[24px] font-bold dark:border-[#6a6e86]"
                id="agent-status-title"
              >
                AI Agent Status
              </h3>
              <AgentList frameClass={frameClass} onSelect={setSelected} selected={selected} statuses={statuses} />
              <p className="mt-5 leading-normal text-[#6b7280] dark:text-[#a3a7ba]">
                상태는 화면 연출이며, 실제 메일·콘텐츠 작업과는 아직 연결되지 않았습니다.
              </p>
            </section>

            <section aria-labelledby="recent-contents-title" className={cn("min-w-0 p-7 max-[900px]:p-5", frameClass)}>
              <h3
                className="mb-[18px] border-b border-[#333] pb-[18px] text-[24px] font-bold dark:border-[#6a6e86]"
                id="recent-contents-title"
              >
                Recent Contents
              </h3>
              <Table className="min-w-[520px] table-fixed border-collapse text-[16px]">
                <TableHeader>
                  <TableRow className="border-0 hover:bg-transparent">
                    {["Title", "Date", "Status", "Actions"].map((heading) => (
                      <TableHead
                        className={cn(cellClass, "bg-[#f3f4f6] font-bold text-inherit dark:bg-[#2a2d40]")}
                        key={heading}
                        scope="col"
                      >
                        {heading}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {RECENT_CONTENTS.map((content) => (
                    <TableRow className="border-0 hover:bg-transparent" key={content.title}>
                      <TableCell className={cellClass}>{content.title}</TableCell>
                      <TableCell className={cellClass}>{content.date}</TableCell>
                      <TableCell className={cellClass}>{content.status}</TableCell>
                      <TableCell className={cn(cellClass, "whitespace-nowrap")}>
                        <span className="text-[#075fa8] dark:text-[#7fb6ff]">Edit</span>
                        <span className="ml-2 text-[#c62828] dark:text-[#ff8a8a]">Delete</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Button className={cn("mt-[18px] min-h-[46px] px-[18px]", darkButtonClass)}>
                + Add New Content
              </Button>
            </section>
          </div>
        </section>
      </div>

      <footer className="mx-auto mt-12 max-w-[1780px] border-t border-[#333] pt-3.5 dark:border-[#6a6e86] max-[600px]:mt-8">
        © meetmooai Admin
      </footer>
    </main>
  );
}
