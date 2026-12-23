import { useMemberStore } from "@/lib/stores/member-store";

// 사무실에서 내 캐릭터 이름표에 쓰는 이름. 백엔드가 users 표에서 찾아 준 로그인한 사람의 이름이다. (MemberGuard 안에서 쓴다)
export function useOfficeMemberName(): string {
  return useMemberStore((state) => state.profile?.name ?? "");
}
