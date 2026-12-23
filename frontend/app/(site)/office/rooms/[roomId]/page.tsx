import { notFound } from "next/navigation";
import { MemberGuard } from "@/components/member/member-guard";
import { RoomView } from "@/components/office/room-view";
import { findOfficeRole, OFFICE_ROLES } from "@/lib/office-roles";

export function generateStaticParams() {
  return OFFICE_ROLES.map((role) => ({ roomId: role.id }));
}

export const dynamicParams = false;

// 사무실의 룸 페이지. 룸 5개가 화면 하나(RoomView)를 함께 쓴다. 입장 규칙은 사무실과 같다.
export default async function OfficeRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const room = findOfficeRole(roomId);
  if (!room) notFound();
  return (
    <MemberGuard space="office">
      <RoomView room={room} />
    </MemberGuard>
  );
}
