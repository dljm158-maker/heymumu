import { create } from "zustand";
import type { MemberProfile } from "@/lib/member-api";

// 팀원 공간(사무실, My Page, 주소록 등)에서 MemberGuard가 백엔드로 확인한 내 정보. 저장하지 않고 새로고침하면 다시 확인한다.
type MemberState = {
  profile: MemberProfile | null;
  setProfile: (profile: MemberProfile | null) => void;
  loggedIn: boolean | null; // 헤더가 백엔드로 확인한 로그인 여부. null이면 아직 모른다.
  setLoggedIn: (loggedIn: boolean | null) => void;
};

export const useMemberStore = create<MemberState>()((set) => ({
  profile: null,
  setProfile: (profile) => set({ profile }),
  loggedIn: null,
  setLoggedIn: (loggedIn) => set({ loggedIn }),
}));
