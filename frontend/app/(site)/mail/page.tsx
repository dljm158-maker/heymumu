import { MemberGuard } from "@/components/member/member-guard";
import { MemberMailView } from "@/components/member/member-mail-view";

// 팀원의 메일 관리 화면. 메일 내용은 관리자만 볼 수 있다. (확인은 MemberGuard와 백엔드)
export default function MailPage() {
  return (
    <MemberGuard>
      <MemberMailView />
    </MemberGuard>
  );
}
