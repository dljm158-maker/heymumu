import { create } from "zustand";

// 관리자 화면 접근 상태. AdminGuard가 백엔드에서 관리자임을 확인하면 연다.
// /admin(과 그 아래 /admin/... 화면)을 떠나거나 새로고침하면 닫히고, 다시 들어올 때 백엔드에 다시 확인한다(저장하지 않는다).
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
