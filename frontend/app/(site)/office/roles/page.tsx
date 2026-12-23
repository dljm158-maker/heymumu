import { MemberGuard } from "@/components/member/member-guard";
import { LoungeRedirect } from "@/components/office/lounge-view";

// 역할을 고르던 옛 주소. 사무실에 들어갈 수 있는 사람(관리자와 3팀)은 라운지로, 나머지는 메인 화면으로 간다.
export default function RoleOfficePage() {
  return (
    <MemberGuard space="office">
      <LoungeRedirect />
    </MemberGuard>
  );
}
