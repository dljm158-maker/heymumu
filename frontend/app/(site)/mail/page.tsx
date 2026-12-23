import { MemberGuard } from "@/components/member/member-guard";
import { MemberMailView } from "@/components/member/member-mail-view";

// 팀원의 메일 관리 화면. 사무실에 들어갈 수 있는 사람만 들어온다. 메일 내용은 관리자만 볼 수 있다. (확인은 MemberGuard와 백엔드)
export default function MailPage() {
  return (
    <MemberGuard space="office">
      <MemberMailView />
    </MemberGuard>
  );
}
