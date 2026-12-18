"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { PageToc } from "@/components/site/page-toc";
import type { TocGroup } from "@/components/site/page-toc";
import { borderClass } from "@/components/cctv/cctv-ui";

export type CctvSection = { id: string; content: ReactNode };

// 주소 끝의 #id (예: /cctv#cctv-folium-map). 서버에서 그릴 때는 알 수 없으므로 빈 값이다.
function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readHash = () => decodeURIComponent(window.location.hash.slice(1));
const readServerHash = () => "";

// #id가 구역 id이거나 "구역 id-"로 시작하면 그 구역을 연다. (cctv-folium-map → cctv-folium)
function findSectionByHash(sections: CctvSection[], hash: string) {
  return sections.find((section) => hash === section.id || hash.startsWith(`${section.id}-`))?.id;
}

// 목차에서 고른 구역 하나만 제목 카드 아래에 보여 준다.
// 목차는 화면에 있는 id만 누를 수 있게 하므로, 고르지 않은 구역도 지우지 않고 숨기기만 한다.
export function CctvSections({
  groups,
  header,
  sections,
}: {
  groups: TocGroup[];
  header: ReactNode;
  sections: CctvSection[];
}) {
  // 목차에서 직접 고른 구역이 있으면 그것을, 없으면 주소의 #id에 맞는 구역을, 그것도 없으면 첫 구역을 보여 준다.
  const [selectedId, setSelectedId] = useState<string>();
  const hash = useSyncExternalStore(subscribeHash, readHash, readServerHash);
  const activeId = selectedId ?? findSectionByHash(sections, hash) ?? sections[0]?.id;

  // 숨겨져 있던 구역이 열린 뒤에 #id 위치로 스크롤한다.
  useEffect(() => {
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, [hash]);

  return (
    <>
      <PageToc groups={groups} onSelect={setSelectedId} />
      <Card
        aria-labelledby="cctv-title"
        className={`gap-0 overflow-visible rounded-[20px] border p-8 text-[16px] text-[#2b2b2b] shadow-[0_2px_10px_rgb(0_0_0/4%)] ring-0 dark:text-foreground max-[760px]:p-5 ${borderClass}`}
        role="region"
      >
        {header}
        {sections.map((section) => (
          <div hidden={section.id !== activeId} key={section.id}>
            {section.content}
          </div>
        ))}
      </Card>
    </>
  );
}
