import { MemberGuard } from "@/components/member/member-guard";
import { RoleOfficeView } from "@/components/office/role-office-view";

// 역할을 고르는 오피스. 사무실에 들어갈 수 있는 사람(관리자와 3팀)만 들어온다. (확인은 MemberGuard와 백엔드)
export default function RoleOfficePage() {
  return (
    <MemberGuard space="office">
      <RoleOfficeView />
    </MemberGuard>
  );
}
