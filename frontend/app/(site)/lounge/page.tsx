import Link from "next/link";
import { MemberGuard } from "@/components/member/member-guard";
import { Button } from "@/components/ui/button";

// 공용 라운지(준비 중). 관리자와 명단 회원이 들어온다. 홈과 로그아웃 버튼은 상단 헤더에 있다. (확인은 MemberGuard와 백엔드)
export default function LoungePage() {
  return (
    <MemberGuard space="lounge">
      <main className="grid flex-1 place-content-center justify-items-center gap-3 px-4 py-16 text-center">
        <h1 className="text-[28px] font-bold">공용 라운지</h1>
        <p className="text-[16px] text-[#586273] dark:text-[#a3a7ba]">준비 중</p>
        <Button className="mt-3 h-11 px-5 text-[15px]" nativeButton={false} render={<Link href="/mypage" />} variant="outline">
          My Page
        </Button>
      </main>
    </MemberGuard>
  );
}
