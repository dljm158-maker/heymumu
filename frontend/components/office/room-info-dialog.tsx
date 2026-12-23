"use client";

import Link from "next/link";
import type { OfficeRoom } from "@/lib/office-room-api";
import type { OfficeRole } from "@/lib/office-roles";
import { enterRoom, useOfficeRoomStore } from "@/lib/stores/office-room-store";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// 사무실에서 룸을 눌렀을 때 뜨는 정보 창. 빈 룸이면 그 역할로 바꿀 수 있다. (동시에 골라도 서버가 한 명만 들여보낸다)
export function RoomInfoDialog({ role, occupant, onClose }: { role: OfficeRole | null; occupant: OfficeRoom | undefined; onClose: () => void }) {
  const entering = useOfficeRoomStore((state) => state.entering);
  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={role !== null}>
      <DialogContent className="sm:max-w-[420px]">
        {role && (
          <>
            <DialogHeader className="flex-row items-center gap-4 pr-8">
              <span className="grid size-16 flex-none place-items-center overflow-hidden rounded-full bg-[#e4e8f0] dark:bg-[#2a2d40]">
                <AgentAvatar className="size-full" look={role.look} />
              </span>
              <div className="grid gap-1.5">
                <DialogTitle className="text-[18px] font-bold">
                  룸 {role.room} · {role.name}
                </DialogTitle>
                <DialogDescription>{role.work}</DialogDescription>
              </div>
            </DialogHeader>
            <p className="flex items-center gap-2 text-[15px]">
              <span aria-hidden="true" className={`size-2.5 flex-none rounded-full ${occupant ? "bg-[#2fb573]" : "bg-[#9aa0ae]"}`} />
              {occupant ? (occupant.is_mine ? "내가 쓰고 있는 룸이에요." : `현재 역할 사용 중: ${occupant.name}`) : "지금 비어 있어요."}
            </p>
            <DialogFooter>
              <Button nativeButton={false} render={<Link href={`/office/rooms/${role.id}`} />} variant={occupant?.is_mine ? "default" : "outline"}>
                {occupant?.is_mine ? "내 룸으로 들어가기" : "룸 보기"}
              </Button>
              {!occupant && (
                <Button
                  disabled={entering}
                  onClick={async () => {
                    await enterRoom(role.id); // 실패하면 안내 문구가 화면 아래에 뜬다
                    onClose();
                  }}
                >
                  {entering ? "바꾸는 중..." : "이 역할로 바꾸기"}
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
