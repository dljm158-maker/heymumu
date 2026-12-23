import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { OfficeRoleId } from "@/lib/office-roles";

// 오피스에서 고른 역할. 이 탭의 sessionStorage에만 저장하고 로그아웃하면 지운다. (서버와 DB에는 저장하지 않는다)
// 화면 표시용이다. 권한 판단에 쓰지 않는다. 저장된 값은 바뀌었을 수 있으니 findOfficeRole로 확인하고 쓴다.
type OfficeRoleState = {
  roleId: OfficeRoleId | null;
  chooseRole: (roleId: OfficeRoleId) => void;
};

export const useOfficeRoleStore = create<OfficeRoleState>()(
  persist(
    (set) => ({
      roleId: null,
      chooseRole: (roleId) => set({ roleId }),
    }),
    {
      name: "meetmooai-office-role",
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ roleId }) => ({ roleId }),
    },
  ),
);

export function clearOfficeRole(): void {
  useOfficeRoleStore.setState({ roleId: null });
  useOfficeRoleStore.persist?.clearStorage();
}
