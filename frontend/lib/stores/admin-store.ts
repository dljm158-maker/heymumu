import { create } from "zustand";

// 관리자 화면 접근 상태. 로그인 성공 직후에만 /admin을 보여 주고,
// /admin(과 그 아래 /admin/... 화면)을 떠나거나 새로고침하면 다시 로그인해야 한다(저장하지 않는다).
type AdminState = {
  unlocked: boolean;
  unlock: () => void;
  lock: () => void;
};

// /admin 또는 그 아래 화면(예: /admin/mail-manager)인지
export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export const useAdminStore = create<AdminState>()((set) => ({
  unlocked: false,
  unlock: () => set({ unlocked: true }),
  lock: () => set({ unlocked: false }),
}));
