import { MemberGuard } from "@/components/member/member-guard";
import { OfficeView } from "@/components/member/office-view";

// 사무실. 백엔드가 입장을 허용한 사람(지금은 관리자와 3팀)만 들어온다. (확인은 MemberGuard와 백엔드)
export default function OfficePage() {
  return (
    <MemberGuard space="office">
      <OfficeView />
    </MemberGuard>
  );
}
