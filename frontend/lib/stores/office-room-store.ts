import { create } from "zustand";
import { MemberApiError } from "@/lib/member-api";
import { enterOfficeRoom, leaveOfficeRoom, syncOfficeRooms } from "@/lib/office-room-api";
import type { OfficeRoom } from "@/lib/office-room-api";
import { findOfficeRole } from "@/lib/office-roles";
import type { OfficeRole, OfficeRoleId } from "@/lib/office-roles";

export const ROOM_TAKEN_MESSAGE = "다른 팀원이 먼저 들어갔어요. 다른 역할을 골라 주세요.";

// 서버가 알려 준 룸 입장 상태. 브라우저에 저장하지 않는다. 화면 표시용이며 다른 권한 판단에 쓰지 않는다.
type OfficeRoomState = {
  rooms: OfficeRoom[] | null; // null이면 아직 확인 전. 확인에 실패하면 마지막 상태를 그대로 둔다.
  unstable: boolean; // 확인이 계속 실패하고 있다
  roomLost: boolean; // 3분 넘게 신호가 끊기는 등으로 내 룸이 비워졌다
  entering: boolean;
  notice: string; // 역할을 고를 수 없을 때의 안내
};

const EMPTY: OfficeRoomState = { rooms: null, unstable: false, roomLost: false, entering: false, notice: "" };

export const useOfficeRoomStore = create<OfficeRoomState>()(() => EMPTY);

// 입장, 나가기, 로그아웃이 일어날 때마다 올린다. 그 전에 보낸 확인 요청의 늦은 응답은 버린다.
let version = 0;

const hasMyRoom = (rooms: OfficeRoom[] | null) => rooms?.some((room) => room.is_mine) === true;

export function resetOfficeRooms(): void {
  version += 1;
  useOfficeRoomStore.setState(EMPTY, true);
}

// 상태를 한 번 확인한다. 실패하면 오류를 던지고 화면의 상태는 건드리지 않는다.
export async function refreshOfficeRooms(): Promise<void> {
  if (useOfficeRoomStore.getState().entering) return; // 입장 응답에 새 상태가 함께 온다
  const startedAt = version;
  const rooms = await syncOfficeRooms();
  if (startedAt !== version) return;
  useOfficeRoomStore.setState((state) => ({
    rooms,
    unstable: false,
    roomLost: !hasMyRoom(rooms) && (state.roomLost || hasMyRoom(state.rooms)),
  }));
}

// 룸에 들어가면 true. 들어가지 못하면 안내 문구를 남기고 false.
export async function enterRoom(roleId: OfficeRoleId): Promise<boolean> {
  if (useOfficeRoomStore.getState().entering) return false;
  version += 1;
  const startedAt = version;
  useOfficeRoomStore.setState({ entering: true, notice: "" });
  try {
    const rooms = await enterOfficeRoom(roleId);
    if (startedAt !== version) return false;
    useOfficeRoomStore.setState({ rooms, entering: false, unstable: false, roomLost: false });
    return true;
  } catch (error) {
    if (startedAt !== version) return false;
    useOfficeRoomStore.setState({
      entering: false,
      notice: error instanceof Error ? error.message : "룸에 들어가지 못했어요. 다시 시도해 주세요.",
    });
    // 누가 들어갔는지 바로 보여 준다. 실패해도 주기적인 확인이 이어진다.
    if (error instanceof MemberApiError && error.status === 409) await refreshOfficeRooms().catch(() => undefined);
    return false;
  }
}

// 로그아웃 직전에 내 룸을 비운다. 실패해도 로그아웃은 막지 않는다. (3분 뒤 서버가 비운다)
export async function leaveMyRoom(): Promise<void> {
  const mine = hasMyRoom(useOfficeRoomStore.getState().rooms);
  resetOfficeRooms();
  if (mine) await leaveOfficeRoom().catch(() => undefined);
}

export function showRoomNotice(notice: string): void {
  useOfficeRoomStore.setState({ notice });
}

// 다른 사람이 쓰고 있는 역할이면 그 룸, 아니면 undefined
export function takenRoom(rooms: OfficeRoom[] | null, roleId: OfficeRoleId | null): OfficeRoom | undefined {
  return rooms?.find((room) => room.role_id === roleId && !room.is_mine);
}

export function useMyOfficeRole(): OfficeRole | undefined {
  return useOfficeRoomStore((state) => findOfficeRole(state.rooms?.find((room) => room.is_mine)?.role_id ?? null));
}
