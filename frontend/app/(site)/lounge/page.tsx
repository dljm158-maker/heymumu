import { MemberGuard } from "@/components/member/member-guard";
import { LoungeView } from "@/components/office/lounge-view";

// 라운지. 관리자와 명단 회원이 들어온다. 홈과 로그아웃 버튼은 상단 헤더에 있다. (확인은 MemberGuard와 백엔드)
export default function LoungePage() {
  return (
    <MemberGuard space="lounge">
      <LoungeView />
    </MemberGuard>
  );
}
