"use client";

import { useEffect, useId, useState } from "react";
import type { ReactNode } from "react";
import { List, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// id는 이동할 요소의 id와 같다. pendingNote는 그 구역이 아직 화면에 없을 때 이름 뒤에 붙는 안내다.
// standalone은 다른 구역을 감추고 혼자 보이는 구역이다. 목차 바로 아래에 나타나므로 스크롤하지 않는다.
export type TocItem = { id: string; label: string; pendingNote?: string; standalone?: boolean };
export type TocGroup = { title: string; items: TocItem[] };

function findAvailableIds(groups: TocGroup[]): string[] {
  return groups
    .flatMap((group) => group.items)
    .filter((item) => document.getElementById(item.id))
    .map((item) => item.id);
}

// 목차 보기/닫기 버튼과 본문 안에 펼쳐지는 목차. children은 버튼 왼쪽에 놓인다.
// onSelect: 항목을 골랐을 때 부르는 함수 (구역을 바꿔 보여 주는 화면에서 쓴다)
export function PageToc({
  groups,
  children,
  onSelect,
}: {
  groups: TocGroup[];
  children?: ReactNode;
  onSelect?: (id: string) => void;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [availableIds, setAvailableIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState(groups[0]?.items[0]?.id);
  const orderedIds = groups.flatMap((group) => group.items.map((item) => item.id));

  // 구역은 작업 단계에 따라 나타나고 사라지므로, 목차가 열려 있는 동안 화면 변화를 따라간다.
  useEffect(() => {
    if (!open) return;
    const observer = new MutationObserver(() => {
      const next = findAvailableIds(groups);
      setAvailableIds((current) => (current.join() === next.join() ? current : next));
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [open, groups]);

  function handleToggle() {
    if (!open) setAvailableIds(findAvailableIds(groups));
    setOpen(!open);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">{children}</div>
        <Button
          aria-controls={open ? panelId : undefined}
          aria-expanded={open}
          className="h-9 rounded-xl px-3.5 text-[13px] font-bold"
          onClick={handleToggle}
        >
          {open ? <X aria-hidden="true" /> : <List aria-hidden="true" />}
          {open ? "목차 닫기" : "목차 보기"}
        </Button>
      </div>

      {open && (
        <nav
          aria-label="목차"
          className={cn(
            "grid grid-cols-2 gap-x-5 gap-y-4 rounded-2xl border border-[#e2e2e2] bg-card p-4 dark:border-[#353850] max-[480px]:grid-cols-1",
            groups.length >= 3 && "grid-cols-3",
          )}
          id={panelId}
        >
          {groups.map((group) => (
            <div key={group.title}>
              <p className="px-2 pb-1.5 text-[13px] font-bold">{group.title}</p>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const available = availableIds.includes(item.id);
                  const active = available && item.id === activeId;
                  const content = (
                    <>
                      <span className="w-5 flex-none">
                        {String(orderedIds.indexOf(item.id) + 1).padStart(2, "0")}
                      </span>
                      <span>
                        {item.label}
                        {!available && item.pendingNote && ` (${item.pendingNote})`}
                      </span>
                    </>
                  );
                  return (
                    <li key={item.id}>
                      {available ? (
                        <a
                          aria-current={active ? "location" : undefined}
                          className={cn(
                            "flex gap-2 rounded-lg px-2 py-1.5 text-[13px] text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-[#0b5cab]",
                            active &&
                              "bg-[#e4e4e4] font-bold text-foreground hover:bg-[#e4e4e4] dark:bg-[#353850] dark:hover:bg-[#353850]",
                          )}
                          href={`#${item.id}`}
                          onClick={(event) => {
                            if (item.standalone) event.preventDefault();
                            setActiveId(item.id);
                            onSelect?.(item.id);
                          }}
                        >
                          {content}
                        </a>
                      ) : (
                        <span
                          aria-disabled="true"
                          className="flex gap-2 px-2 py-1.5 text-[13px] text-muted-foreground opacity-60"
                        >
                          {content}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      )}
    </div>
  );
}
