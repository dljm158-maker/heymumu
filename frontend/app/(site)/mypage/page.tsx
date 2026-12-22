import { MemberGuard } from "@/components/member/member-guard";
import { MypageView } from "@/components/member/mypage-view";

// 팀원의 My Page. 비밀번호 설정 전인 회원도 들어올 수 있다. (확인은 MemberGuard와 백엔드)
export default function MypagePage() {
  return (
    <MemberGuard>
      <MypageView />
    </MemberGuard>
  );
}
